package ro.voost.mesh;

import java.io.IOException;
import java.net.InetAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import ro.voost.diagnostic.Invitation;
import ro.voost.diagnostic.Transfer;

/** Use actual client, enrolment and TLS over local sockets. Only Wi-Fi and time are doubles. */
public final class ClientProbe {
    public interface Enroll { String send(String request) throws Exception; }
    public interface Read { byte[] get(int n) throws Exception; }
    public interface State { void expect(int n, String value) throws Exception; }

    private static String seal(LogEnrollment book, int n) throws Exception {
        return Invitation.seal(book.request(n), "Voost-local", Invitation.random(32),
                Invitation.random(32), Invitation.random(32), 90);
    }

    private static boolean empty(byte[] data) { return Arrays.equals(data, new byte[data.length]); }

    private static void lifecycle() throws Exception {
        AtomicInteger label = new AtomicInteger(1);
        AtomicLong time = new AtomicLong();
        LogEnrollment book = new LogEnrollment(label::get, time::get);
        AtomicInteger run = new AtomicInteger();
        assert "FAILED".equals(book.request(2));
        String old = seal(book, 1);
        assert "AWAITING".equals(book.state(1));
        time.addAndGet(Invitation.VALID_MS);
        assert "FAILED".equals(book.state(1));
        assert "FAILED".equals(book.apply(old, run::set)) && run.get() == 0;
        String invalidated = seal(book, 1);
        label.set(3);
        assert "FAILED".equals(book.apply(invalidated, run::set));
        assert "FAILED".equals(book.apply(seal(book, 3), r -> { throw new IllegalStateException(); }));
        String invitation = seal(book, 3);
        assert "STARTING".equals(book.apply(invitation, run::set));
        assert "FAILED".equals(book.apply(invitation, run::set));
        assert "FAILED".equals(book.request(3));
        assert book.claim(run.get() + 1) == null;
        LogEnrollment.Job previous = book.claim(run.get());
        assert previous != null && book.claim(run.get()) == null;
        assert !book.stop(1) && book.valid(previous);
        book.update(previous, "CONNECTED");
        assert "CONNECTED".equals(book.state(3));
        assert book.stop(3) && "STOPPED".equals(book.state(3));
        previous.access.close();
        assert "STARTING".equals(book.apply(seal(book, 3), run::set));
        LogEnrollment.Job fresh = book.claim(run.get());
        book.end(previous, true);
        book.update(previous, "FAILED");
        assert book.valid(fresh) && "STARTING".equals(book.state(3));
        time.set(fresh.deadline);
        assert !book.valid(fresh);
        book.end(fresh, true);
        fresh.access.close();
        assert book.activeLabel() == 0 && "STOPPED".equals(book.state(3));
        assert "STARTING".equals(book.apply(seal(book, 3), run::set));
        label.set(2);
        assert book.claim(run.get()) == null && book.activeLabel() == 0;
        System.out.println("OK · client V2, etichetă, invitație consumată, oprire, generații și termen");
    }

    private static final class FakeWifi implements LogLink.Wifi {
        int dial, closes;
        boolean joined;
        volatile Socket current;
        private final int actualPort;
        FakeWifi(int port) { actualPort = port; }
        @Override public void join(String name, String psk) {
            assert "Exercitiu-Voost".equals(name) && psk.matches("[a-f0-9]{64}") && !joined;
            joined = true;
        }
        @Override public Socket connect(int port) throws IOException {
            assert joined && port == Transfer.PORT;
            if (++dial == 1) throw new IOException("DHCP");
            return current = new Socket(InetAddress.getLoopbackAddress(), actualPort);
        }
        @Override public void close() {
            closes++;
            if (current != null) {
                try { current.close(); } catch (IOException ignored) { }
            }
        }
    }

    private static byte[] payload(int count) {
        byte[] raw = new byte[count];
        Arrays.fill(raw, (byte)'X');
        if (count > 0) raw[count - 1] = '\n';
        return raw;
    }

    public static void verify(int port, Enroll enroll, Read read, State state, Runnable shutdown) throws Exception {
        lifecycle();
        AtomicInteger label = new AtomicInteger(1), run = new AtomicInteger(), calls = new AtomicInteger();
        AtomicLong clock = new AtomicLong(1000);
        LogEnrollment book = new LogEnrollment(label::get, clock::get);
        assert "STARTING".equals(book.apply(enroll.send(book.request(1)), run::set));
        LogEnrollment.Job job = book.claim(run.get());
        FakeWifi wifi = new FakeWifi(port);
        AtomicReference<String> previous = new AtomicReference<>();
        CountDownLatch reconnect = new CountDownLatch(1);
        LogLink link = new LogLink(wifi, clock::get, delay -> {
            assert delay <= 2500 && delay > 0;
            clock.addAndGet(delay);
            if ("OFFLINE".equals(previous.get()) && !reconnect.await(6, TimeUnit.SECONDS))
                throw new AssertionError("Revenirea nu a fost cerută");
        }, job.deadline, () -> book.valid(job), s -> {
            previous.set(s);
            book.update(job, s);
        }, out -> {
            switch (calls.incrementAndGet()) {
                case 1: break; // an empty tablet log
                case 2: out.write(payload(Transfer.MAX_BYTES)); break;
                case 3: out.write(payload(Transfer.MAX_BYTES + 1)); break;
                default: out.write(payload(23));
            }
        });
        ExecutorService worker = Executors.newSingleThreadExecutor();
        Future<?> process = worker.submit(() -> {
            link.serve(job.access);
            book.end(job, false);
            return null;
        });
        try {
            state.expect(1, "CONNECTED");
            assert read.get(1).length == 0;
            byte[] max = payload(Transfer.MAX_BYTES);
            byte[] header = ("VLOG1 1 " + max.length + " " + Transfer.hex(Transfer.hash(max)) + "\n")
                    .getBytes(StandardCharsets.US_ASCII);
            byte[] answer = read.get(1);
            assert answer.length == header.length + max.length;
            assert Arrays.equals(header, Arrays.copyOf(answer, header.length));
            assert Arrays.equals(max, Arrays.copyOfRange(answer, header.length, answer.length));
            try {
                read.get(1);
                throw new AssertionError("Export prea mare acceptat");
            } catch (IOException expected) { }
            state.expect(1, "OFFLINE");
            reconnect.countDown();
            state.expect(1, "CONNECTED");
            assert read.get(1).length > 23;
            shutdown.run();
            process.get(7, TimeUnit.SECONDS);
            assert wifi.closes > 0 && wifi.dial >= 3;
            assert book.activeLabel() == 0 && empty(job.access.psk) && empty(job.access.token);
        } finally {
            reconnect.countDown();
            link.close();
            worker.shutdownNow();
        }
        System.out.println("OK · LogLink real, TLS local, jurnal gol, limită, întrerupere și revenire");
    }
}
