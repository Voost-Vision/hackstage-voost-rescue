package ro.voost.lab.route;

import android.bluetooth.*;
import android.bluetooth.le.*;
import android.content.Context;
import android.os.*;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

// Capture observations in memory. Forward a selected run to the real, renamed
// lab writer to check the export separately with the project's verifier.
final class TraceLog {
    final List<String> rows = new ArrayList<>();
    final List<String> priorities = new ArrayList<>();
    final List<String> screens = new ArrayList<>();
    static final java.util.concurrent.atomic.AtomicInteger missed = FileTraceLog.missed;
    private final FileTraceLog file;
    int stops;
    TraceLog(Context context, int label, int size, String mode) {
        RouteTest host = (RouteTest)context.getApplicationContext();
        host.log = this;
        file = host.files == null ? null : new FileTraceLog(host, label, size, mode);
    }
    static void export(Context c, java.io.OutputStream out) throws java.io.IOException { FileTraceLog.export(c, out); }
    void record(String side, String event, String code, int port, Frame frame) {
        if (file != null) file.record(side, event, code, port, frame);
        if ("stop".equals(event)) stops++;
        if ("screen".equals(event)) {
            assert side.equals("app") && frame == null && port == -1;
            screens.add(code);
        }
        if ("priority".equals(event)) {
            assert frame == null && port == -1;
            priorities.add(side + "." + code);
        }
        if (frame != null) rows.add(side + "." + event + ("receive".equals(event) ? "." + code : ""));
    }
}

// One Context per phone. The harness delivers Android callbacks manually.
// The real two workers, registration, fragment queues and routing code run here.
public final class RouteTest extends Context {
    enum Priority {
        DEFAULT("", null), NORMAL(":normal", null), ACCEPT(":high", "accepted"),
        REFUSE(":high", "rejected"), DENY(":high", "unavailable"), MISSING(":high", "unavailable");

        final String suffix, result;
        Priority(String suffix, String result) {
            this.suffix = suffix;
            this.result = result;
        }
    }

    private static final UUID ENTRY = UUID.fromString("db714d70-4c12-4aa9-bcd1-60ce441a0de7");
    private static final byte[] REGISTER = {(byte) 0xf0, 4};
    private final BluetoothLeScanner scan = manager.getAdapter().getBluetoothLeScanner();
    private final BluetoothLeAdvertiser ad = manager.getAdapter().getBluetoothLeAdvertiser();
    private final BluetoothDevice peer = new BluetoothDevice();
    Relay relay;
    TraceLog log;
    private BluetoothGattServer server;
    private int id;

    RouteTest() {}

    RouteTest(Plan p) {
        relay = new Relay(this, p, new Handler(new HandlerThread("main")), () -> {});
    }

    private void advertise() {
        server = manager.server;
        server.callback.onServiceAdded(0, server.service);
        assert ad.main.uuids.equals(Collections.singletonList(server.service.getUuid()));
        assert ad.main.uuids.contains(ENTRY) == (!relay.plan.fixed || relay.plan.node == 1);
        assert server.service.input.getUuid().equals(UUID.fromString("db714d71-4c12-4aa9-bcd1-60ce441a0de7"));
        assert server.service.output.getUuid().equals(UUID.fromString("db714d72-4c12-4aa9-bcd1-60ce441a0de7"));
        assert server.service.input.getProperties() == 10 && server.service.output.getProperties() == 16;
        ad.callback.onStartSuccess(null);
    }

    private void connect(RouteTest child, Priority priority) {
        BluetoothGatt client = null;
        if (child != null) {
            assert child.scan.active != null && child.scan.service.equals(server.service.getUuid());
            List<ParcelUuid> ids = new ArrayList<>();
            ids.add(new ParcelUuid(server.service.getUuid()));
            if (ad.scan != null) {
                UUID route = ad.scan.uuids.get(0);
                assert route.getMostSignificantBits() >>> 32 == 0xdb714e71L;
                ids.add(new ParcelUuid(route));
            }
            child.scan.active.onScanResult(1, new ScanResult(peer, new ScanRecord(ids), -53));
            SystemClock.advance(1350);
            client = peer.link;
            assert client != null && child.scan.active == null;
            client.service = server.service;
            client.allowPriority = priority != Priority.REFUSE;
            if (priority == Priority.DENY) client.priorityFailure = new SecurityException();
            client.missingPriority = priority == Priority.MISSING;
            assert client.priorityCalls == 0;
            int before = child.log.priorities.size();
            peer.callback.onConnectionStateChange(client, 0, 2);
            peer.callback.onConnectionStateChange(client, 0, 2); // duplicate, same GATT
            assert client.priorityCalls == (priority.result == null ? 0 : 1);
            List<String> added = child.log.priorities.subList(before, child.log.priorities.size());
            if (priority.result == null) assert added.isEmpty();
            else assert added.equals(Arrays.asList("out.request_high", "out." + priority.result)) : added;
            peer.callback.onServicesDiscovered(client, 0);
            assert client.read && !client.subscribed && client.pending == null;
        }
        server.clients.add(peer);
        server.callback.onConnectionStateChange(peer, 0, 2);
        server.callback.onCharacteristicReadRequest(peer, ++id, 0, server.service.input);
        assert server.lastStatus == 0 && server.response.length == 1;
        assert server.response[0] == (Build.VERSION.SDK_INT < 26 ? 1 : 7);
        if (client != null) {
            if (Build.VERSION.SDK_INT >= 33)
                peer.callback.onCharacteristicRead(client, server.service.input, server.response, 0);
            else {
                server.service.input.setValue(server.response);
                peer.callback.onCharacteristicRead(client, server.service.input, 0);
            }
            assert client.subscribed && client.pending == null;
        }
        server.callback.onDescriptorWriteRequest(peer, ++id, server.service.output.cccd,
                false, true, 0, new byte[]{1, 0});
        assert server.lastStatus == 0;
        if (client == null) {
            assert !write(new byte[]{(byte) 0xf0, 1});
            assert write(REGISTER);
            assert !write(new byte[17]);
            assert server.pending == null;
        } else {
            peer.callback.onDescriptorWrite(client, server.service.output.cccd, 0);
            assert Arrays.equals(Arrays.copyOf(client.pending, 2), REGISTER);
            assert client.pending.length == (relay.plan.fixed ? 2 : 3 + relay.labels.length() * 4);
            finishWrite();
            child.advertise();
        }
    }

    private boolean write(byte[] bytes) {
        server.callback.onCharacteristicWriteRequest(peer, ++id, server.service.input, false, true, 0, bytes);
        assert server.lastId == id;
        return server.lastStatus == 0;
    }

    private void finishWrite() {
        assert write(peer.link.pending);
        peer.link.pending = null;
        peer.callback.onCharacteristicWrite(peer.link, server.service.input, 0);
    }

    private byte[] notifyPart(int header, int index) {
        assert server.pending == peer;
        byte[] part = server.part;
        assert part.length == 18 && part[0] == header && part[1] == index;
        server.pending = null;
        server.callback.onNotificationSent(peer, 0);
        if (peer.link != null) {
            if (Build.VERSION.SDK_INT >= 33) peer.callback.onCharacteristicChanged(peer.link, server.service.output, part);
            else {
                server.service.output.setValue(part);
                peer.callback.onCharacteristicChanged(peer.link, server.service.output);
            }
        }
        return part;
    }

    private static void fragment(byte[] part, int header, int index) {
        assert part != null && part.length == 18 && part[0] == header && part[1] == index;
    }

    static byte[] send(RouteTest[] path, CentralChannel phone, int header, byte[] data) {
        for (int i = 0; i < path.length; i++) {
            RouteTest r = path[i];
            for (int j = 0; j < 4; j++) {
                if (i == 0) {
                    fragment(data, header, j);
                    assert r.write(data);
                    data = phone.written();
                } else {
                    fragment(r.peer.link.pending, header, j);
                    r.finishWrite();
                }
            }
        }
        return data;
    }

    static Frame drain(RouteTest[] path, CentralChannel phone, int header) {
        Frame echo = null;
        for (int i = path.length - 1; i >= 0; i--) {
            RouteTest r = path[i];
            for (int j = 0; j < 4; j++) {
                byte[] part = r.notifyPart(header, j);
                if (i == 0) echo = phone.notification(part);
            }
        }
        return echo;
    }

    private static String roundTrip(RouteTest[] path, String route, int header, String packet) {
        CentralChannel phone = new CentralChannel(4);
        phone.written();
        int slot = header & 1;
        byte[] data = phone.offer(header < 2 ? slot : 2, slot, packet);
        for (RouteTest r : path) r.log.rows.clear();
        assert send(path, phone, header, data) == null;
        Frame echo = drain(path, phone, header);
        for (int i = 0; i < path.length; i++) {
            RouteTest r = path[i];
            String evidence = i > 0 ? "via_" : route.length() == r.relay.plan.size ? "entry_" : "shortcut_";
            List<String> events = new ArrayList<>();
            events.add("in.receive." + evidence + route.substring(i));
            if (i + 1 < path.length) Collections.addAll(events, "out.send", "out.write", "out.reply");
            Collections.addAll(events, "in.return", "in.notify");
            assert events.equals(r.log.rows) : r.log.rows;
            assert r.relay.entry.equals(i == 0 ? route : "");
            assert r.relay.received == r.relay.notified && r.server.pending == null;
        }
        assert echo != null && echo.slot == slot && phone.receivingPort() == (header < 2 ? 2 : slot);
        return echo.packet;
    }

    static RouteTest[] start(boolean fixed, String route, int total) {
        return start(fixed, route, total, Priority.DEFAULT);
    }

    static RouteTest[] start(boolean fixed, String route, int total, Priority priority) {
        SystemClock.advance(8000);
        RouteTest[] path = new RouteTest[route.length()];
        int end = path.length - 1;
        for (int i = 0; i <= end; i++) {
            String role = fixed ? "fixed" : i == end ? "end" : "auto";
            // Only the last outgoing link varies. Even an explicit :high at the end is inert.
            String suffix = i >= end - 1 ? priority.suffix : "";
            Plan p = Plan.parse(role + ":" + route.charAt(i) + ":" + total + suffix);
            assert p != null && p.end == (i == end);
            assert p.highPriority == (i == end - 1 && priority.result != null);
            path[i] = new RouteTest(p);
        }
        for (int i = 0; i <= end; i++) path[Build.VERSION.SDK_INT == 25 ? i : end - i].relay.start();
        wire(path, route, priority);
        return path;
    }

    static void wire(RouteTest[] path, String route, Priority priority) {
        int end = path.length - 1;
        for (int i = 0; i < end; i++) {
            String choice = path[i].relay.plan.highPriority ? "app.high" : "app.normal";
            assert path[i].log.priorities.equals(Collections.singletonList(choice));
        }
        path[end].advertise();
        // Two simulated clients share the scan limiter of a single JVM.
        if (end == 2) SystemClock.advance(7000);
        for (int i = end; i >= 0; i--)
            path[i].connect(i == 0 ? null : path[i - 1], i == end ? priority : Priority.DEFAULT);
        assert path[end].log.priorities.isEmpty();
        assert path[0].relay.received == 0;
        assert path[0].relay.labels.equals(route);
    }

    void checkRunning(String route, int messages) {
        assert ad.callback != null && !server.closed && scan.active == null;
        assert relay.labels.equals(route) && relay.received == messages && relay.notified == messages;
        if (!relay.plan.end) assert relay.written == messages && relay.replies == messages;
        assert relay.drops == 0 && log.stops == 0;
    }

    void checkStopped() {
        assert ad.callback == null && scan.active == null && server.closed;
        assert log.stops == 1;
    }

    static void reconnect(RouteTest[] path, Priority response) {
        assert path.length == 2;
        RouteTest first = path[0], end = path[1];
        BluetoothDevice device = end.peer;
        BluetoothGatt old = device.link;
        int before = first.log.priorities.size();
        device.callback.onConnectionStateChange(old, 133, 0);
        end.server.clients.remove(device);
        end.server.callback.onConnectionStateChange(device, 0, 0);
        assert old.closed && first.server.closed && first.ad.callback == null;
        SystemClock.advance(7000); // next scan and idle GATT server refresh
        if (end.server.closed) end.advertise();
        device.callback.onConnectionStateChange(old, 0, 2); // stale success
        assert first.log.priorities.size() == before;
        end.connect(first, response);
        assert device.link != old;
        first.connect(null, Priority.DEFAULT);
        assert first.log.priorities.size() == before + (response.result == null ? 0 : 2);
        assert end.log.priorities.isEmpty();
    }

    static void cut(RouteTest[] path) {
        int lost = path.length == 3 ? 1 : path.length - 1;
        path[lost].relay.stop();
        for (int i = lost; i > 0; i--) {
            BluetoothDevice d = path[i].peer;
            d.callback.onConnectionStateChange(d.link, 133, 0);
            assert path[i - 1].ad.callback == null && path[i - 1].server.closed;
        }
        for (RouteTest r : path) {
            if (r.relay.plan.fixed && r.ad.callback != null) assert !r.ad.main.uuids.contains(ENTRY);
            if (r != path[lost]) r.relay.stop();
            assert r.ad.callback == null && r.server.closed;
        }
    }

    public static void main(String[] args) throws Exception {
        Build.VERSION.SDK_INT = Integer.parseInt(args[0]);
        boolean fixed = args[1].equals("fixed");
        String route = args[2];
        int total = Integer.parseInt(args[3]);
        assert Plan.parse("fixed:3:2") == null && Plan.parse("auto:1:1") == null;
        for (String invalid : new String[]{"auto:1:2:", "auto:1:2:HIGH", "fixed:2:3:low",
                "fixed:1:2:high:normal", "end:1:2:other", "auto:1:1:high", "fixed:3:2:high"})
            assert Plan.parse(invalid) == null;
        assert !Plan.parse("fixed:1:2").service(2).equals(Plan.parse("fixed:1:3").service(2));
        assert !Plan.accepts(0x31, 0x232, 0x231) && !Plan.accepts(0x31, 0x22, 0);
        assert !Plan.accepts(0x31, 0x32, 0x132) && Plan.accepts(0x31, 0x32, 0x33);
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        RouteTest[] path = start(fixed, route, total);
        for (String line; (line = in.readLine()) != null;) {
            if (line.equals("cut")) {
                cut(path);
                System.out.println("offline");
            } else if (line.equals("resume")) {
                path = start(fixed, route, total);
                System.out.println("ready");
            } else {
                System.out.println(roundTrip(path, route, line.charAt(0) - '0', line.substring(2)));
            }
        }
        cut(path);
    }
}
