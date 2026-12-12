package ro.voost.hub;

import java.io.*;
import java.util.Arrays;
import java.util.Set;
import java.util.concurrent.*;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.LongSupplier;
import java.security.GeneralSecurityException;
import javax.net.ssl.SSLServerSocket;
import javax.net.ssl.SSLSocket;
import ro.voost.diagnostic.Invitation;
import ro.voost.diagnostic.Transfer;

/** One instance per local hotspot. The reader can only ask the tablet for its exercise log. */
final class Collector implements Closeable {
    private final SSLServerSocket server;
    private final long deadline;
    private final LongSupplier now;
    private final String ssid;
    private final byte[] psk, pin;
    private final Slot[] slots = {null, new Slot(), new Slot(), new Slot()};
    private final Set<SSLSocket> opening = ConcurrentHashMap.newKeySet();
    private final ExecutorService auth = new ThreadPoolExecutor(0, 5, 15, TimeUnit.SECONDS,
            new SynchronousQueue<>(), new ThreadPoolExecutor.AbortPolicy());
    private final ScheduledThreadPoolExecutor tasks = new ScheduledThreadPoolExecutor(4);
    private volatile boolean closed;
    private final Thread listener;

    Collector(SSLServerSocket server, String ssid, byte[] psk, byte[] pin, long deadline, LongSupplier now) {
        this.server = server;
        this.ssid = ssid;
        this.psk = psk.clone();
        this.pin = pin.clone();
        this.deadline = deadline;
        this.now = now;
        tasks.setRemoveOnCancelPolicy(true);
        tasks.setExecuteExistingDelayedTasksAfterShutdownPolicy(false);
        listener = new Thread(this::listen, "Voost - diagnostic");
    }

    void start() {
        for (int i = 1; i <= 3; i++)
            tasks.scheduleWithFixedDelay(slots[i]::ping, 4, 4, TimeUnit.SECONDS);
        tasks.schedule(this::close, Math.max(0, deadline - now.getAsLong()), TimeUnit.MILLISECONDS);
        listener.start();
    }

    boolean alive() { return !closed && now.getAsLong() < deadline && !server.isClosed() && listener.isAlive(); }
    String state(int n) { return alive() ? slots[n].state() : "STOPPED"; }

    String enroll(String request) throws GeneralSecurityException {
        int n = Invitation.requestNode(request);
        int seconds = (int) ((deadline - now.getAsLong()) / 1000);
        if (!alive() || n == 0 || seconds < 1) throw new GeneralSecurityException();
        Slot slot = slots[n];
        synchronized (slot) {
            if (closed || slot.peer != null) throw new GeneralSecurityException();
            byte[] token = Invitation.random(32);
            String reply = Invitation.seal(request, ssid, psk, pin, token, seconds);
            slot.erase();
            slot.secret = token;
            slot.expires = Math.min(deadline, now.getAsLong() + Invitation.VALID_MS);
            slot.seen = false;
            return reply;
        }
    }

    byte[] snapshot(int n) throws IOException {
        Peer peer = slots[n].peer;
        if (!alive() || peer == null) throw new IOException();
        return peer.exchange(true);
    }

    private static void discard(Closeable c) {
        try { c.close(); } catch (IOException | RuntimeException ignored) { }
    }

    private void listen() {
        try {
            while (!closed) {
                SSLSocket socket = (SSLSocket) server.accept();
                opening.add(socket);
                try { auth.execute(() -> authenticate(socket)); }
                catch (RejectedExecutionException full) {
                    opening.remove(socket);
                    discard(socket);
                }
            }
        } catch (IOException | RuntimeException ignored) {
            // A failed listener must stop the associated hotspot.
        } finally { close(); }
    }

    private void authenticate(SSLSocket socket) {
        boolean attached = false;
        ScheduledFuture<?> timer = null;
        try {
            timer = tasks.schedule(() -> discard(socket), 10, TimeUnit.SECONDS);
            Transfer wire = new Transfer(socket, false);
            int n = wire.identify();
            Slot slot = slots[n];
            byte[] secret;
            synchronized (slot) {
                if (!slot.available()) return;
                secret = slot.secret;
            }
            wire.verify(n, secret);
            socket.setSoTimeout(9000);
            synchronized (slot) {
                if (!slot.available() || slot.secret != secret || !timer.cancel(false)) return;
                slot.peer = new Peer(slot, socket, wire, n);
                slot.seen = true;
                slot.expires = deadline;
                attached = true;
            }
        } catch (IOException | GeneralSecurityException | RuntimeException ignored) {
            // No peer-controlled details are sent to logcat or the interface.
        } finally {
            if (timer != null) timer.cancel(false);
            opening.remove(socket);
            if (!attached) discard(socket);
        }
    }

    @Override public void close() {
        synchronized (this) {
            if (closed) return;
            closed = true;
        }
        discard(server);
        auth.shutdownNow();
        for (SSLSocket s : opening) discard(s);
        for (int n = 1; n <= 3; n++) slots[n].stop();
        tasks.shutdownNow();
        Arrays.fill(psk, (byte) 0);
    }

    private final class Slot {
        byte[] secret;
        boolean seen;
        long expires;
        volatile Peer peer;

        void erase() {
            if (secret != null) Arrays.fill(secret, (byte) 0);
            secret = null;
        }
        boolean available() {
            return !closed && peer == null && secret != null && now.getAsLong() < expires;
        }
        synchronized String state() {
            if (peer != null) return "CONNECTED";
            if (secret == null) return "AWAITING";
            if (now.getAsLong() >= expires) return "FAILED";
            return seen ? "OFFLINE" : "STARTING";
        }
        void ping() {
            Peer p = peer;
            if (p != null) {
                try { p.exchange(false); } catch (IOException ignored) { }
            }
        }
        void stop() {
            Peer p;
            synchronized (this) {
                erase();
                p = peer;
                peer = null;
            }
            if (p != null) p.stop();
        }
    }

    private final class Peer {
        final Slot slot;
        final SSLSocket socket;
        final Transfer wire;
        final int node;
        final ReentrantLock lock = new ReentrantLock();

        Peer(Slot slot, SSLSocket socket, Transfer wire, int node) {
            this.slot = slot;
            this.socket = socket;
            this.wire = wire;
            this.node = node;
        }

        byte[] exchange(boolean export) throws IOException {
            try {
                if (!lock.tryLock(export ? 1800 : 0, TimeUnit.MILLISECONDS)) throw new IOException();
            } catch (InterruptedException stopped) {
                Thread.currentThread().interrupt();
                throw new IOException();
            }
            ScheduledFuture<?> timer = null;
            try {
                if (closed || slot.peer != this) throw new IOException();
                timer = tasks.schedule(this::drop, export ? 20 : 6, TimeUnit.SECONDS);
                byte[] result;
                if (export) result = wire.snapshot(node);
                else { wire.ping(); result = null; }
                if (!timer.cancel(false) || closed || slot.peer != this) throw new IOException();
                return result;
            } catch (IOException | GeneralSecurityException | RuntimeException failure) {
                drop();
                throw new IOException();
            } finally {
                if (timer != null) timer.cancel(false);
                lock.unlock();
            }
        }

        void drop() {
            synchronized (slot) {
                if (slot.peer == this) slot.peer = null;
            }
            discard(socket);
        }

        void stop() {
            if (lock.tryLock()) {
                try { wire.finish(); } catch (IOException | RuntimeException ignored) { }
                finally { lock.unlock(); }
            }
            drop();
        }
    }
}
