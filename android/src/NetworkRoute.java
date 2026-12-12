package ro.voost.mesh;

import java.io.Closeable;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URI;
import java.net.URISyntaxException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Objects;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ScheduledThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/** Optional phone-to-desk transport. Only the phone can authenticate a reply. */
public final class NetworkRoute implements Closeable {
    public interface Listener {
        void reply(int slot, String packet);
        void status(String state);
    }

    private static final int TIMEOUT_MS = 1500;
    private static final int DEADLINE_MS = 3000;
    private final URI origin;
    private final Listener listener;
    private final Attempt[] pending = new Attempt[2];
    // Two independent POSTs and room for both deadlines even if I/O blocks.
    private final ScheduledThreadPoolExecutor workers = new ScheduledThreadPoolExecutor(4);
    private boolean closed;

    public NetworkRoute(String endpoint, Listener listener) {
        origin = parse(endpoint);
        this.listener = Objects.requireNonNull(listener);
        workers.setRemoveOnCancelPolicy(true);
        workers.setExecuteExistingDelayedTasksAfterShutdownPolicy(false);
    }

    public static boolean valid(String endpoint) {
        return parse(endpoint) != null;
    }

    private static URI parse(String endpoint) {
        if (endpoint == null) return null;
        try {
            URI uri = new URI(endpoint).parseServerAuthority();
            String host = uri.getHost();
            int port = uri.getPort();
            if (host == null || host.indexOf('%') >= 0 || port == 0 || port > 65535) return null;
            // Require a bare origin, without credentials, escaped hosts or ambiguous ports.
            String authority = port == -1 ? host : host + ":" + port;
            String path = uri.getRawPath();
            if (!authority.equals(uri.getRawAuthority()) || uri.getRawQuery() != null
                    || uri.getRawFragment() != null || !("".equals(path) || "/".equals(path))) return null;
            if ("https".equalsIgnoreCase(uri.getScheme())) return uri;
            if ("http".equalsIgnoreCase(uri.getScheme()) && localAddress(host)) return uri;
        } catch (URISyntaxException ignored) {
            // No fallback destination.
        }
        return null;
    }

    private static boolean localAddress(String host) {
        if (host.equals("127.0.0.1")) return true;
        // URI validated the literal. Only IPv6 unique local addresses (fc00::/7).
        if (host.startsWith("[")) return host.matches("(?i)\\[f[cd][0-9a-f]{2}:[0-9a-f:.]+\\]");
        String[] parts = host.split("\\.", -1);
        if (parts.length != 4) return false;
        for (String part : parts) {
            if (!part.matches("0|[1-9][0-9]{0,2}") || Integer.parseInt(part) > 255) return false;
        }
        int first = Integer.parseInt(parts[0]);
        int second = Integer.parseInt(parts[1]);
        return first == 10 || (first == 172 && second >= 16 && second <= 31)
                || (first == 192 && second == 168);
    }

    public synchronized void send(int slot, String packet) {
        if (closed || origin == null || slot < 0 || slot >= pending.length || pending[slot] != null) return;
        try {
            Attempt attempt = new Attempt(Frame.data(slot, packet));
            pending[slot] = attempt;
            attempt.deadline = workers.schedule(attempt::expire, DEADLINE_MS, TimeUnit.MILLISECONDS);
            workers.execute(attempt);
        } catch (IOException ignored) {
            // Never forward malformed output from the page.
        }
    }

    @Override public synchronized void close() {
        if (closed) return;
        closed = true;
        for (Attempt attempt : pending) {
            if (attempt != null && !attempt.expired && attempt.connection != null) {
                // disconnect() can block on the platform. Keep it off the UI thread.
                workers.execute(attempt.connection::disconnect);
            }
        }
        workers.shutdown();
    }

    private final class Attempt implements Runnable {
        final Frame frame;
        ScheduledFuture<?> deadline;
        HttpURLConnection connection;
        boolean expired;

        Attempt(Frame frame) {
            this.frame = frame;
        }

        void expire() {
            HttpURLConnection active;
            synchronized (NetworkRoute.this) {
                if (closed || pending[frame.slot] != this) return;
                expired = true;
                active = connection;
                // Hold the slot until the worker actually exits, even during slow DNS.
                listener.status("retry");
            }
            if (active != null) active.disconnect();
        }

        @Override public void run() {
            String reply = null;
            try {
                URL url = origin.resolve("/v1/alert/" + frame.slot).toURL();
                HttpURLConnection http = (HttpURLConnection) ("http".equals(url.getProtocol())
                        ? url.openConnection(Proxy.NO_PROXY) : url.openConnection());
                synchronized (NetworkRoute.this) {
                    if (closed || expired) return;
                    connection = http;
                }
                reply = post(http);
            } catch (IOException | SecurityException ignored) {
                // The phone controls retries. Do not log addresses or packet data.
            } finally {
                if (connection != null) connection.disconnect();
                synchronized (NetworkRoute.this) {
                    deadline.cancel(false);
                    pending[frame.slot] = null;
                    if (!closed && !expired) {
                        if (reply != null) listener.reply(frame.slot, reply);
                        if (!closed) listener.status(reply == null ? "retry" : "ready");
                    }
                }
            }
        }

        private String post(HttpURLConnection http) throws IOException {
            http.setInstanceFollowRedirects(false);
            http.setUseCaches(false);
            http.setConnectTimeout(TIMEOUT_MS);
            http.setReadTimeout(TIMEOUT_MS);
            http.setRequestMethod("POST");
            http.setDoOutput(true);
            http.setFixedLengthStreamingMode(64);
            http.setRequestProperty("Content-Type", "text/plain");
            http.setRequestProperty("Accept-Encoding", "identity");
            http.setRequestProperty("Connection", "close");
            try (OutputStream out = http.getOutputStream()) {
                synchronized (NetworkRoute.this) {
                    if (closed || expired) return null;
                }
                out.write(frame.packet.getBytes(StandardCharsets.US_ASCII));
            }

            // A 202, redirect or error can never supply a confirmation.
            if (http.getResponseCode() != HttpURLConnection.HTTP_OK) return null;
            String type = http.getHeaderField("Content-Type");
            if (type == null || !"text/plain".equalsIgnoreCase(type.split(";", 2)[0].trim())) return null;
            String encoding = http.getContentEncoding();
            if (encoding != null && !"identity".equalsIgnoreCase(encoding)) return null;
            int length = http.getContentLength();
            if (length != -1 && length != 64) return null;
            byte[] body = new byte[64];
            try (DataInputStream in = new DataInputStream(http.getInputStream())) {
                in.readFully(body);
                if (in.read() != -1) return null;
            }
            return Frame.data(frame.slot, new String(body, StandardCharsets.US_ASCII)).packet;
        }
    }
}
