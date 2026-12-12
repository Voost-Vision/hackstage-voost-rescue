package ro.voost.mesh;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Base64;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/** Host JDK only. The stub sees opaque, synthetic frames, never real alerts. */
public final class NetworkRouteTest implements NetworkRoute.Listener {
    private static String packet(int seed) {
        byte[] data = new byte[46];
        for (int i = 0; i < data.length; i++) data[i] = (byte) (seed + i * 31);
        return Base64.getEncoder().encodeToString(data);
    }

    private static final String A = packet(1), B = packet(2);
    private static final String RECEIVED_A = packet(3), RECEIVED_B = packet(4), TAKEN_A = packet(5);
    private final Thread caller = Thread.currentThread();
    private final BlockingQueue<String> events = new LinkedBlockingQueue<>();
    private final BlockingQueue<HttpExchange> requests = new LinkedBlockingQueue<>();
    private String origin;

    @Override public void reply(int slot, String packet) {
        events.add(Thread.currentThread() == caller ? "synchronous" : slot + "/" + packet);
    }

    @Override public void status(String state) {
        events.add(Thread.currentThread() == caller ? "synchronous" : state);
    }

    private static void check(boolean ok, String message) {
        if (!ok) throw new AssertionError(message);
    }

    private void event(String expected) throws InterruptedException {
        String actual = events.poll(5, TimeUnit.SECONDS);
        check(expected.equals(actual), "Expected " + expected + ", got " + actual);
    }

    private void quiet() throws InterruptedException {
        check(requests.poll(250, TimeUnit.MILLISECONDS) == null, "Unexpected request");
        check(events.isEmpty(), "Unexpected event " + events.peek());
    }

    private HttpExchange request(int slot, String packet) throws Exception {
        HttpExchange request = requests.poll(3, TimeUnit.SECONDS);
        check(request != null, "No request on slot " + slot);
        check(request.getRequestMethod().equals("POST"), "Wrong method");
        check(request.getRequestURI().toString().equals("/v1/alert/" + slot), "Wrong path");
        check("text/plain".equals(request.getRequestHeaders().getFirst("Content-Type")), "Wrong type");
        byte[] body = new byte[64];
        try (DataInputStream in = new DataInputStream(request.getRequestBody())) {
            in.readFully(body);
            check(in.read() == -1 && Arrays.equals(body, packet.getBytes(StandardCharsets.US_ASCII)),
                    "Wrong body");
        }
        return request;
    }

    private static void respond(HttpExchange request, int code, String type, String body) throws IOException {
        if (type != null) request.getResponseHeaders().set("Content-Type", type);
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        // Cover both fixed-length and chunked responses.
        request.sendResponseHeaders(code, "text/plain".equals(type) ? 0 : bytes.length);
        try (OutputStream out = request.getResponseBody()) {
            out.write(bytes);
        } finally {
            request.close();
        }
    }

    private void endpoints() throws Exception {
        for (String endpoint : new String[] {
                origin, origin + "/", "https://desk.invalid", "HTTPS://desk.invalid:443/",
                "https://[::1]:8443", "http://10.0.0.1", "http://172.16.0.1:1",
                "http://172.31.255.254:65535", "http://192.168.10.2/", "http://[fd00::a]"
        }) check(NetworkRoute.valid(endpoint), "Rejected origin " + endpoint);
        for (String endpoint : new String[] {
                null, "", " ", "desk.invalid", "ftp://10.0.0.1", "https:", "https:///path",
                "https://user@desk.invalid", "https://desk.invalid:", "https://desk.invalid:0",
                "https://desk.invalid:65536", "https://desk.invalid?", origin + "#", origin + "//",
                origin + "/v1/alert/0", "http://localhost", "http://192.168.1.1.invalid",
                "http://127.0.0.1@desk.invalid", "http://desk.invalid@127.0.0.1",
                "http://127.0.0.2", "http://127.1", "http://2130706433", "http://10.0.0.256",
                "http://010.0.0.1", "http://172.15.255.255", "http://172.32.0.1",
                "http://192.169.0.1", "http://169.254.1.2", "http://203.0.113.1",
                "http://[2001:db8::1]", "http://[::ffff:127.0.0.1]", "http://[fd::1]"
        }) check(!NetworkRoute.valid(endpoint), "Accepted origin " + endpoint);
        for (String unset : new String[] { null, "", origin + "/unconfigured" }) {
            try (NetworkRoute route = new NetworkRoute(unset, this)) {
                route.send(0, A);
                quiet();
            }
        }
    }

    private void twoPhones(NetworkRoute route) throws Exception {
        route.send(0, A);
        HttpExchange first = request(0, A);
        for (int i = 0; i < 20; i++) route.send(0, A);
        route.send(1, B);
        respond(request(1, B), 200, "Text/Plain; charset=UTF-8", RECEIVED_B);
        event("1/" + RECEIVED_B);
        event("ready");
        respond(first, 202, "text/plain", TAKEN_A);
        event("retry");
        quiet();

        route.send(0, A);
        respond(request(0, A), 200, "text/plain", RECEIVED_A);
        event("0/" + RECEIVED_A);
        event("ready");
        route.send(0, A);
        HttpExchange next = request(0, A);
        route.send(1, B);
        // Only A has a new snapshot after the simulated operator action.
        HttpExchange other = request(1, B);
        respond(next, 200, "text/plain", TAKEN_A);
        event("0/" + TAKEN_A);
        event("ready");
        respond(other, 200, "text/plain", RECEIVED_B);
        event("1/" + RECEIVED_B);
        event("ready");
        quiet();
    }

    private void reject(NetworkRoute route, int code, String type, String body) throws Exception {
        route.send(0, A);
        HttpExchange request = request(0, A);
        if (code / 100 == 3) request.getResponseHeaders().set("Location", origin + "/unexpected");
        respond(request, code, type, body);
        event("retry");
    }

    private void invalid(NetworkRoute route) throws Exception {
        route.send(-1, A);
        route.send(2, B);
        route.send(0, null);
        for (String malformed : new String[] {
                A.substring(1), A + "\n", A.substring(0, 62) + "AA", "_" + A.substring(1),
                "ș" + A.substring(2)
        }) {
            route.send(0, malformed);
            reject(route, 200, "text/plain", malformed);
        }
        reject(route, 200, null, RECEIVED_A);
        reject(route, 200, "text/plainx", RECEIVED_A);
        reject(route, 200, "text/plain; charset=UTF-8", RECEIVED_A + "\n");
        route.send(0, A);
        HttpExchange encoded = request(0, A);
        encoded.getResponseHeaders().set("Content-Encoding", "gzip");
        respond(encoded, 200, "text/plain", RECEIVED_A);
        event("retry");
        for (int code : new int[] { 201, 202, 302, 307, 400, 503 }) {
            reject(route, code, "text/plain", TAKEN_A);
        }
        quiet();
    }

    private void slow(NetworkRoute route) throws Exception {
        route.send(0, A);
        HttpExchange stalled = request(0, A);
        event("retry");
        stalled.close();

        route.send(1, B);
        HttpExchange trickle = request(1, B);
        trickle.getResponseHeaders().set("Content-Type", "text/plain");
        trickle.sendResponseHeaders(200, 64);
        try (OutputStream out = trickle.getResponseBody()) {
            for (int i = 0; i < 45 && events.isEmpty(); i++) {
                out.write(RECEIVED_B.charAt(i));
                out.flush();
                Thread.sleep(100);
            }
        } catch (IOException disconnected) {
            // The absolute deadline disconnects a stream making slow progress.
        } finally {
            trickle.close();
        }
        check("retry".equals(events.poll()), "Slow body outlived deadline");
        quiet();
    }

    private void closeDuringReply(NetworkRoute route) throws Exception {
        route.send(0, A);
        HttpExchange pending = request(0, A);
        route.close();
        route.send(1, B);
        try {
            respond(pending, 200, "text/plain", TAKEN_A);
        } catch (IOException disconnected) {
            // close() may already have torn down the connection.
        }
        quiet();
    }

    private void run() throws Exception {
        HttpServer stub = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        stub.createContext("/", requests::add);
        stub.start();
        origin = "http://127.0.0.1:" + stub.getAddress().getPort();
        try (NetworkRoute route = new NetworkRoute(origin + "/", this)) {
            endpoints();
            twoPhones(route);
            invalid(route);
            slow(route);
            closeDuringReply(route);
        } finally {
            stub.stop(0);
        }
        System.out.println("OK · loopback, sloturi A/B, 202, erori, redirecționări, limite, închidere");
    }

    public static void main(String[] args) throws Exception {
        new NetworkRouteTest().run();
    }
}
