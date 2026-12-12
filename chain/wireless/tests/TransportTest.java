package ro.voost.hub;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import javax.net.ssl.*;
import ro.voost.diagnostic.Invitation;
import ro.voost.diagnostic.Transfer;

public final class TransportTest {
    private static final String SSID = "Exercitiu-Voost";
    private static final AtomicLong TIME = new AtomicLong(1000);
    private static final ExecutorService POOL = Executors.newCachedThreadPool();
    private static final byte[] PSK = Invitation.random(32);
    private static byte[] pin;
    private static Collector collector;
    private static SSLServerSocket server;
    private static final CountDownLatch gate = new CountDownLatch(3);
    private static final CountDownLatch release = new CountDownLatch(1);
    private static final AtomicBoolean first = new AtomicBoolean(true);
    private static final InetAddress ADDRESS = InetAddress.getLoopbackAddress();

    interface Attempt { void run() throws Exception; }
    private static void rejected(Attempt attempt) throws Exception {
        try { attempt.run(); throw new AssertionError("Acceptare neașteptată"); }
        catch (GeneralSecurityException | IOException expected) { }
    }

    private static void invitation() throws Exception {
        assert Transfer.hex(Invitation.derive(SSID, "doar-exercitiu-123")).equals(
                "5d0f75707b775cbb888d447e893cade3b88dd7bea8fdd15e8e5b3555859fbd37");
        final byte[] token = Invitation.random(32);
        rejected(() -> new Invitation.Request(4, 0));
        Invitation.Request a = new Invitation.Request(1, 0);
        String rq = a.text();
        String grant = Invitation.seal(rq, SSID, PSK, pin, token, 100);
        assert rq.startsWith("RQ1.1.") && grant.startsWith("JOIN1.1.");
        assert !grant.contains(SSID) && !grant.contains(Transfer.hex(PSK));
        rejected(() -> Invitation.seal(rq + "=", SSID, PSK, pin, token, 100));
        rejected(() -> Invitation.seal(rq, SSID, PSK, pin, token, 5401));
        try (Invitation.Access ok = a.open(grant, 333)) {
            assert ok.ssid.equals(SSID) && ok.node == 1 && ok.seconds == 100;
            assert Arrays.equals(ok.psk, PSK) && Arrays.equals(ok.token, token) && Arrays.equals(ok.pin, pin);
        }
        rejected(() -> a.open(grant, 334));
        Invitation.Request b = new Invitation.Request(2, 0);
        rejected(() -> b.open(grant.replace("JOIN1.1.", "JOIN1.2."), 4));
        Invitation.Request c = new Invitation.Request(3, 0);
        String late = Invitation.seal(c.text(), SSID, PSK, pin, token, 100);
        rejected(() -> c.open(late, Invitation.VALID_MS));
        System.out.println("OK · invitație, poziție, integritate, expirare și folosire unică");
    }

    private static Invitation.Access enroll(int n) throws Exception {
        Invitation.Request rq = new Invitation.Request(n, TIME.get());
        String reply = collector.enroll(rq.text());
        return rq.open(reply, TIME.get());
    }

    private static SSLSocket dial(byte[] expected) throws Exception {
        return (SSLSocket) Transfer.pinned(expected).createSocket(ADDRESS, server.getLocalPort());
    }

    private static byte[] record(int n) {
        return ("{\"v\":1,\"node\":" + n + ",\"mode\":\"" + (n == 3 ? "loop" : "hop")
                + "\",\"session\":\"ab12f100-00" + n + "\",\"size\":3,\"seq\":1,\"wall\":1000,"
                + "\"t\":0,\"event\":\"start\",\"side\":\"app\",\"code\":\"ok\",\"ms\":-1,"
                + "\"ref\":\"\",\"port\":-1,\"slot\":-1,\"battery\":90}\n").getBytes(StandardCharsets.US_ASCII);
    }

    private static Future<Boolean> client(Invitation.Access join, boolean failOnce) {
        return POOL.submit(() -> {
            try (SSLSocket s = dial(join.pin)) {
                Transfer link = new Transfer(s, true);
                link.login(join.node, join.token);
                s.setSoTimeout(18000);
                while (link.command(dest -> {
                    gate.countDown();
                    try {
                        if (!release.await(6, TimeUnit.SECONDS)) throw new IOException();
                    } catch (InterruptedException stopped) { throw new IOException(); }
                    dest.write(record(join.node));
                    if (failOnce && first.compareAndSet(true, false)) throw new IOException();
                })) { /* rerun until closed */ }
                return true;
            } catch (IOException expected) { return false; }
        });
    }

    private static void state(int n, String value) throws Exception {
        long end = System.nanoTime() + TimeUnit.SECONDS.toNanos(7);
        while (!value.equals(collector.state(n))) {
            if (System.nanoTime() >= end) throw new AssertionError(n + " " + collector.state(n));
            Thread.sleep(10);
        }
    }

    private static void snapshot(int n) throws Exception {
        byte[] raw = record(n);
        String header = "VLOG1 " + n + " " + raw.length + " " + Transfer.hex(Transfer.hash(raw)) + "\n";
        byte[] expected = (header + new String(raw, StandardCharsets.US_ASCII)).getBytes(StandardCharsets.US_ASCII);
        assert Arrays.equals(collector.snapshot(n), expected);
    }

    private static void session() throws Exception {
        collector.start();
        state(1, "AWAITING");
        rejected(() -> collector.snapshot(1));
        try (Invitation.Access old = enroll(1)) {
            TIME.addAndGet(Invitation.VALID_MS);
            state(1, "FAILED");
            rejected(() -> { try (SSLSocket s = dial(pin)) {
                new Transfer(s, true).login(1, old.token);
            } });
        }
        try (Invitation.Access t1 = enroll(1); Invitation.Access t2 = enroll(2); Invitation.Access t3 = enroll(3)) {
            state(1, "STARTING");
            rejected(() -> { try (SSLSocket s = dial(Invitation.random(32))) { new Transfer(s, true); } });
            rejected(() -> { try (SSLSocket s = dial(pin)) { new Transfer(s, true).login(2, t1.token); } });
            Future<Boolean> a = client(t1, false), b = client(t2, true), c = client(t3, false);
            for (int n = 1; n <= 3; n++) state(n, "CONNECTED");
            rejected(() -> enroll(2));
            Future<?> one = POOL.submit(() -> { snapshot(1); return null; });
            Future<?> two = POOL.submit(() -> { rejected(() -> collector.snapshot(2)); return null; });
            Future<?> three = POOL.submit(() -> { snapshot(3); return null; });
            assert gate.await(6, TimeUnit.SECONDS);
            release.countDown();
            for (Future<?> f : Arrays.asList(one, two, three)) f.get(8, TimeUnit.SECONDS);
            assert !b.get(4, TimeUnit.SECONDS);
            state(2, "OFFLINE");
            b = client(t2, false);
            state(2, "CONNECTED");
            for (int n = 1; n <= 3; n++) snapshot(n);
            collector.close();
            for (Future<Boolean> f : Arrays.asList(a,b,c)) assert f.get(5, TimeUnit.SECONDS);
            for (int n = 1; n <= 3; n++) state(n, "STOPPED");
            rejected(() -> collector.snapshot(1));
        }
        System.out.println("OK · TLS pe loopback, 3 citiri suprapuse, pierdere T2, reconectare, 3 capturi și oprire");
    }

    public static void main(String[] args) throws Exception {
        KeyStore keys = KeyStore.getInstance("PKCS12");
        char[] testOnly = "voost-fictiv".toCharArray();
        try (InputStream input = new FileInputStream(args[0])) { keys.load(input, testOnly); }
        pin = Transfer.hash(keys.getCertificate("test").getEncoded());
        KeyManagerFactory managers = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        managers.init(keys, testOnly);
        SSLContext ssl = SSLContext.getInstance("TLS");
        ssl.init(managers.getKeyManagers(), null, null);
        invitation();
        server = (SSLServerSocket) ssl.getServerSocketFactory().createServerSocket(0, 5, ADDRESS);
        collector = new Collector(server, SSID, PSK, pin, TIME.get()+Invitation.MAX_SECONDS*1000L, TIME::get);
        try {
            session();
            server = (SSLServerSocket) ssl.getServerSocketFactory().createServerSocket(0, 5, ADDRESS);
            collector = new Collector(server, SSID, PSK, pin, TIME.get() + Invitation.MAX_SECONDS*1000L, TIME::get);
            collector.start();
            ro.voost.mesh.ClientProbe.verify(server.getLocalPort(), collector::enroll, collector::snapshot,
                    TransportTest::state, collector::close);
        } finally { collector.close(); POOL.shutdownNow(); }
    }
}
