package ro.voost.mesh;

import java.io.Closeable;
import java.io.IOException;
import java.net.Socket;
import java.security.GeneralSecurityException;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.function.LongSupplier;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import ro.voost.diagnostic.Invitation;
import ro.voost.diagnostic.Transfer;

/** One read-only exercise connection. A stop retires the current profile and all its sockets. */
final class LogLink implements Closeable {
    interface Wifi extends Closeable {
        void join(String name, String psk) throws IOException;
        Socket connect(int port) throws IOException;
        @Override void close();
    }
    interface Wait { void pause(long duration) throws InterruptedException; }

    private final Wifi wifi;
    private final LongSupplier now;
    private final Wait wait;
    private final long deadline;
    private final BooleanSupplier valid;
    private final Consumer<String> status;
    private final Transfer.Source journal;
    private volatile boolean closed;

    LogLink(Wifi wifi, LongSupplier now, Wait wait, long deadline, BooleanSupplier valid,
            Consumer<String> status, Transfer.Source journal) {
        this.wifi = wifi;
        this.now = now;
        this.wait = wait;
        this.deadline = deadline;
        this.valid = valid;
        this.status = status;
        this.journal = journal;
    }

    private boolean active() {
        return !closed && now.getAsLong() < deadline && valid.getAsBoolean();
    }

    private void check() throws IOException {
        if (!active()) throw new IOException();
    }

    void serve(Invitation.Access access) throws IOException, GeneralSecurityException, InterruptedException {
        try {
            check();
            SSLSocketFactory sockets = Transfer.pinned(access.pin);
            wifi.join(access.ssid, Transfer.hex(access.psk));
            long retryUntil = Math.min(deadline, now.getAsLong() + Invitation.VALID_MS);
            boolean seen = false;
            while (active()) {
                if (now.getAsLong() >= retryUntil) throw new IOException();
                boolean joined = false;
                try (Socket raw = wifi.connect(Transfer.PORT);
                     SSLSocket socket = (SSLSocket) sockets.createSocket(raw, "voost.local", Transfer.PORT, true)) {
                    check();
                    Transfer link = new Transfer(socket, true);
                    link.login(access.node, access.token);
                    socket.setSoTimeout(18000);
                    check();
                    seen = joined = true;
                    status.accept("CONNECTED");
                    while (active()) {
                        if (!link.command(destination -> {
                            check();
                            journal.write(destination);
                            check();
                        })) return;
                    }
                    return;
                } catch (IOException lost) {
                    if (!active()) return;
                    if (joined) retryUntil = Math.min(deadline, now.getAsLong() + 120000);
                    status.accept(seen ? "OFFLINE" : "STARTING");
                    long left = retryUntil - now.getAsLong();
                    if (left <= 0) throw lost;
                    wait.pause(Math.min(2500, left));
                }
            }
        } finally {
            close();
            access.close();
        }
    }

    @Override public void close() {
        closed = true;
        wifi.close();
    }
}
