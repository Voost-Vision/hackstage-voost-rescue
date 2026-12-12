package ro.voost.mesh;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.content.Context;
import android.os.Build;
import android.os.HandlerThread;
import android.os.ParcelUuid;
import android.os.SystemClock;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

// Fictional radio inputs. Drive the real Central, including its worker,
// per-operation deadlines, registration, data fragments and reconnection.
public final class AutoCentralTest implements Radio.Events {
    private static final UUID SERVICE = UUID.fromString("95ead2d4-480c-466a-847f-851eca6bb80d");
    private static final UUID DIRECT = UUID.fromString("56524d71-8123-fedc-0000-000000000000");
    private static final UUID BRANCH = UUID.fromString("56524d71-8123-fedc-0a0b-0c0d00000000");
    private static final UUID NETWORK = UUID.fromString("56524d72-8123-fedc-0000-000000000000");
    private static final int SELF = 0xf02a4080;
    private static final byte[] ROOT = {0x71, (byte) 0x81, 0x23, (byte) 0xfe, (byte) 0xdc};
    private static final byte[] HOP = {0x71, (byte) 0x81, 0x23, (byte) 0xfe, (byte) 0xdc, 10, 11, 12, 13};
    private static final byte[] IP = {0x72, (byte) 0x81, 0x23, (byte) 0xfe, (byte) 0xdc};

    private final Context context = new Context();
    private final BluetoothLeScanner scanner = context.manager.getAdapter().getBluetoothLeScanner();
    private final Central client;
    private final int self;
    private final BluetoothDevice a = new BluetoothDevice(), b = new BluetoothDevice(), c = new BluetoothDevice();
    private final List<String> statuses = new ArrayList<>();
    private int paths;
    private Thread publisher;
    private byte[] published;
    private BleRelayProtocol<Integer> relay;
    private BluetoothGatt link;
    private String delivered;

    private AutoCentralTest(boolean echo) {
        this(echo, SELF);
    }

    private AutoCentralTest(boolean echo, int self) {
        this.self = self;
        SystemClock.advance(30000);
        client = new Central(context, SERVICE, this, self, echo, path -> {
            assert HandlerThread.current && publisher == null && published == null;
            publisher = Thread.currentThread();
            published = path;
            paths++;
        });
        client.start();
        assert scanner.active != null && SERVICE.equals(ScanFilter.service);
    }

    @Override public void status(int mask, int count, String state) {
        if ("ready".equals(state)) {
            assert publisher == Thread.currentThread() && mask == 7 && published != null;
            publisher = null;
        } else {
            assert publisher == null && mask == 0;
            published = null; // host withdraws the entrance
        }
        statuses.add(state);
    }

    @Override public void trace(String event, String code, Frame frame) {
        assert publisher == null; // no intervening trace between onPath and ready
    }

    @Override public void packet(int port, int slot, String packet) {
        assert published != null && delivered == null && publisher == null;
        delivered = port + " " + slot + " " + packet;
    }

    private static ScanResult result(BluetoothDevice device, int dbm, UUID... ids) {
        List<ParcelUuid> list = new ArrayList<>();
        for (UUID id : ids) list.add(new ParcelUuid(id));
        return new ScanResult(device, new ScanRecord(list), dbm);
    }

    private void hear(BluetoothDevice device, int dbm, UUID id) {
        scanner.active.onScanResult(1, result(device, dbm, SERVICE, id));
    }

    private void select(BluetoothDevice expected) {
        ScanCallback old = scanner.active;
        SystemClock.advance(599);
        assert scanner.active == old && expected.link == null;
        SystemClock.advance(1);
        assert scanner.active == null;
        old.onScanResult(1, result(new BluetoothDevice(), -1, SERVICE, DIRECT));
        if (Build.VERSION.SDK_INT < 26) {
            SystemClock.advance(749);
            assert expected.link == null;
            SystemClock.advance(1);
        }
        assert expected.link != null;
    }

    private void register(BluetoothDevice device, byte[] announced) {
        link = device.link;
        assert link != null && !link.closed && published == null;
        client.onConnectionStateChange(link, 0, 2);
        client.onServicesDiscovered(link, 0);
        client.onDescriptorWrite(link, link.service.rx.cccd, 0);
        assert Arrays.equals(link.pending, ByteBuffer.allocate(2 + announced.length)
                .put((byte) 0xf0).put((byte) 4).put(announced).array());
        assert published == null;
    }

    private void complete(int status) {
        link.pending = null;
        client.onCharacteristicWrite(link, link.service.tx, status);
    }

    // Exercise the parent's path check after integration with b092f6d. On
    // the original branch only, simulate that check before the fixed header.
    @SuppressWarnings("unchecked")
    private boolean admitted(byte[] parentPath) throws Exception {
        byte[] value = link.pending;
        try {
            relay = BleRelayProtocol.class.getDeclaredConstructor(byte[].class).newInstance(parentPath);
        } catch (NoSuchMethodException fixedPortsOnly) {
            if (!Arrays.equals(parentPath, Arrays.copyOfRange(value, 2, value.length))) return false;
            value = Arrays.copyOf(value, 2);
            relay = new BleRelayProtocol<>();
        }
        relay.connect(0);
        assert relay.subscribe(0, true);
        try {
            relay.write(0, value);
            return relay.port(0) == Frame.COMBINED;
        } catch (IOException rejected) {
            assert relay.port(0) == -1;
            return false;
        }
    }

    private void accept(byte[] announced) throws Exception {
        int before = paths;
        assert admitted(announced);
        if (Build.VERSION.SDK_INT < 26) HandlerThread.current = false;
        complete(0);
        if (!HandlerThread.current) {
            assert published == null;
            HandlerThread.current = true;
            SystemClock.advance(0);
        }
        assert Arrays.equals(published, ByteBuffer.allocate(announced.length + 4)
                .put(announced).putInt(self).array());
        client.onCharacteristicWrite(link, link.service.tx, 0); // duplicate success
        assert paths == before + 1 && publisher == null;
        assert "ready".equals(statuses.get(statuses.size() - 1));
    }

    private void absent() {
        try {
            new Central(context, SERVICE, this, 0, true, value -> {});
            throw new AssertionError("self=0");
        } catch (IllegalArgumentException expected) {}
        ScanCallback scan = scanner.active;
        scan.onScanResult(1, new ScanResult(a));
        scan.onScanResult(1, new ScanResult(a, new ScanRecord(null), -10));
        scan.onScanResult(1, result(a, -10, SERVICE));
        scan.onScanResult(1, result(a, -10, DIRECT));
        scan.onScanResult(1, result(a, -10, SERVICE, DIRECT, BRANCH));
        scan.onScanResult(1, result(a, -10, SERVICE, DIRECT, NETWORK));
        for (String id : new String[] {
            "56524c71-8123-fedc-0000-000000000000", // unrelated prefix
            "56524d70-8123-fedc-0000-000000000000", // unknown mode
            "56524d71-0000-0000-0000-000000000000", // no root
            "56524d71-0000-0000-0a0b-0c0d00000000", // gap at root
            "56524d71-8123-fedc-0000-000010203040", // gap in the middle
            "56524d71-8123-fedc-0a0b-0c0d10203040", // fourth tablet
            "56524d71-8123-fedc-8123-fedc00000000", // duplicate
            "56524d71-f02a-4080-0000-000000000000", // self at root
            "56524d71-8123-fedc-f02a-408000000000"  // self at end
        }) hear(a, -10, UUID.fromString(id));
        hear(a, -10, NETWORK);
        SystemClock.advance(12000);
        assert a.link == null && paths == 0 && scanner.active == null;
        assert statuses.toString().equals("[dial, retry]");
        SystemClock.advance(1500);
        hear(a, -10, DIRECT);
        scanner.active.onScanFailed(ScanCallback.SCAN_FAILED_SCANNING_TOO_FREQUENTLY);
        SystemClock.advance(29999);
        assert scanner.active == null && paths == 0 && a.link == null;
        SystemClock.advance(1);
        assert scanner.active != null;
        SystemClock.advance(90000);
        for (int i = 1; i < scanner.starts.size(); i++)
            assert scanner.starts.get(i) - scanner.starts.get(i - 1) >= 7000;
        assert paths == 0 && scanner.starts.size() > 5;
        client.close();
    }

    private void order(boolean reverse, int directSignal, boolean viaBranch) throws Exception {
        if (!reverse) hear(a, directSignal, DIRECT);
        scanner.active.onScanResult(1, result(b, -45, BRANCH, SERVICE));
        if (reverse) hear(a, directSignal, DIRECT);
        hear(c, 127, DIRECT); // unavailable RSSI
        BluetoothDevice best = viaBranch ? b : a;
        byte[] path = viaBranch ? HOP : ROOT;
        select(best);
        assert c.link == null && (viaBranch ? a : b).link == null;
        register(best, path);
        accept(path);
        assert statuses.toString().equals("[dial, ready]");
        client.close();
    }

    private void ip() throws Exception {
        hear(a, -10, DIRECT);
        hear(b, -20, NETWORK);
        hear(b, -20, BRANCH); // same device, wrong mode supersedes old observation
        hear(c, -80, NETWORK);
        select(c);
        register(c, IP);
        accept(IP);
        assert a.link == null && b.link == null;
        client.close();
    }

    private static UUID advertise(byte[] path) {
        ByteBuffer data = ByteBuffer.allocate(16);
        data.put(new byte[] {0x56, 0x52, 0x4d}).put(path);
        return new UUID(data.getLong(0), data.getLong(8));
    }

    private static void trial() {
        BluetoothDevice root = new BluetoothDevice(), middle = new BluetoothDevice(), entry = new BluetoothDevice();
        UUID two = UUID.fromString("56524d72-8123-fedc-0a0b-0c0d00000000");
        UUID three = UUID.fromString("56524d72-8123-fedc-0a0b-0c0d0a0b0c0e");
        assert Central.deskPathDepth(new ScanResult(root), SERVICE) == 0;
        assert Central.deskPathDepth(result(root, -30, SERVICE, NETWORK), SERVICE) == 1;
        assert Central.deskPathDepth(result(middle, -40, two, SERVICE), SERVICE) == 2;
        assert Central.deskPathDepth(result(entry, -50, SERVICE, three), SERVICE) == 3;
        assert Central.deskPathDepth(result(root, -30, SERVICE, DIRECT), SERVICE) == 0;
        assert Central.deskPathDepth(result(middle, -40, BRANCH, SERVICE), SERVICE) == 0;
        assert Central.deskPathDepth(result(entry, -50, three), SERVICE) == 0;
        assert Central.deskPathDepth(result(entry, -50, SERVICE, two, three), SERVICE) == 0;
        for (String id : new String[] {
                "56524d72-0000-0000-0a0b-0c0d0a0b0c0e",
                "56524d72-8123-fedc-0000-00000a0b0c0e",
                "56524d72-8123-fedc-8123-fedc0a0b0c0e",
                "56524d72-8123-fedc-0a0b-0c0d8123fedc",
                "56524d72-8123-fedc-0a0b-0c0d0a0b0c0d"
        }) assert Central.deskPathDepth(result(entry, -40, SERVICE, UUID.fromString(id)), SERVICE) == 0;

        SystemClock.advance(30000);
        Context context = new Context();
        BluetoothLeScanner scanner = context.manager.getAdapter().getBluetoothLeScanner();
        Radio.Events events = new Radio.Events() {
            public void status(int mask, int count, String state) {}
            public void packet(int port, int slot, String packet) { throw new AssertionError(); }
        };
        boolean phone = Build.VERSION.SDK_INT >= 31;
        Central client = phone ? new Central(context, 0, events)
                : new Central(context, SERVICE, events, SELF, false, path -> {});
        client.requireDeskPath(phone ? 3 : 2);
        client.start();
        UUID service = ScanFilter.service;
        ScanCallback scan = scanner.active;
        assert scan != null;
        try {
            client.requireDeskPath(0);
            throw new AssertionError("running trial changed");
        } catch (IllegalStateException expected) {}
        scan.onScanResult(1, result(root, -12, service, NETWORK));
        scan.onScanResult(1, result(root, -12, service, DIRECT));
        scan.onScanResult(1, result(entry, -15, service, two, three));
        if (phone) scan.onScanResult(1, result(middle, -18, service, two));
        else scan.onScanResult(1, result(entry, -18, service, three));
        SystemClock.advance(1500);
        assert scanner.active == scan && root.link == null && middle.link == null && entry.link == null;
        BluetoothDevice chosen = phone ? entry : middle;
        scan.onScanResult(1, result(chosen, -81, service, phone ? three : two));
        SystemClock.advance(1350);
        assert chosen.link != null && root.link == null && (phone ? middle : entry).link == null;
        client.close();
    }

    private static void swap() throws Exception {
        int other = 0x0a0b0c0d;
        for (int first : new int[] {SELF, other}) {
            AutoCentralTest upper = new AutoCentralTest(true, first);
            upper.hear(upper.a, -60, DIRECT);
            upper.select(upper.a);
            upper.register(upper.a, ROOT);
            upper.accept(ROOT);
            upper.client.close();

            AutoCentralTest lower = new AutoCentralTest(true, first == SELF ? other : SELF);
            lower.hear(lower.b, -55, advertise(upper.published));
            lower.select(lower.b);
            lower.register(lower.b, upper.published);
            lower.accept(upper.published);
            assert lower.published.length == 13;
            lower.client.close();

            AutoCentralTest extra = new AutoCentralTest(true, 0x12345678);
            extra.hear(extra.a, -10, advertise(lower.published));
            SystemClock.advance(12000);
            assert extra.a.link == null && extra.paths == 0;
            extra.client.close();
        }
    }

    private void refused() throws Exception {
        hear(a, -30, DIRECT);
        hear(a, -32, BRANCH); // advertise a changed path on the same device
        hear(b, -52, DIRECT);
        hear(c, -80, BRANCH);
        select(a);
        register(a, HOP);
        assert !admitted(ROOT);
        complete(6); // the parent no longer advertises this path
        assert a.link.closed && paths == 0 && published == null;
        SystemClock.advance(250);
        assert b.link != null && scanner.starts.size() == 1;
        client.onConnectionStateChange(b.link, 133, 0);
        SystemClock.advance(250);
        register(c, HOP);
        client.onCharacteristicWrite(a.link, a.link.service.tx, 0);
        client.onConnectionStateChange(b.link, 0, 0);
        assert paths == 0 && !c.link.closed;
        accept(HOP);
        assert statuses.toString().equals("[dial, retry, dial, retry, dial, ready]");
        client.close();
    }

    private void timeout() throws Exception {
        hear(a, -40, DIRECT);
        hear(b, -60, BRANCH);
        select(a);
        register(a, ROOT);
        SystemClock.advance(12000);
        assert a.link.closed && paths == 0;
        SystemClock.advance(250);
        register(b, HOP);
        accept(HOP);
        client.close();
    }

    private void expired() throws Exception {
        hear(a, -20, DIRECT);
        hear(b, -55, BRANCH);
        select(a);
        register(a, ROOT);
        accept(ROOT);
        SystemClock.advance(20000);
        client.onConnectionStateChange(link, 0, 0);
        assert published == null && link.closed;
        SystemClock.advance(1500);
        assert scanner.active != null && b.link == null;
        hear(a, -20, DIRECT);
        hear(b, -55, BRANCH);
        select(b); // a newly failed parent yields to an untried one
        register(b, HOP);
        accept(HOP);
        assert paths == 2;
        client.close();
    }

    private void cancelled() {
        hear(a, -30, DIRECT);
        SystemClock.advance(600);
        client.close();
        SystemClock.advance(30000);
        assert paths == 0 && scanner.active == null && (a.link == null || a.link.closed);
    }

    private void closedBeforeAck() {
        hear(a, -35, DIRECT);
        select(a);
        register(a, ROOT);
        client.close();
        complete(0);
        assert paths == 0 && published == null && link.closed;
    }

    private void transfer(int from, int slot, String packet) throws Exception {
        client.send(from, slot, packet);
        Frame frame = null;
        for (int i = 0; i < 4; i++) {
            assert frame == null;
            frame = relay.write(0, link.pending);
            complete(0);
        }
        assert frame != null && frame.slot == slot && packet.equals(frame.packet);
        assert relay.sendingPort(0) == from;
        int to = frame.destination(from);
        assert relay.offer(to, frame);
        delivered = null;
        for (int i = 0; i < 4; i++) {
            byte[] fragment = relay.next().value;
            if (Build.VERSION.SDK_INT >= 33) client.onCharacteristicChanged(link, link.service.rx, fragment);
            else {
                link.service.rx.setValue(fragment);
                client.onCharacteristicChanged(link, link.service.rx);
            }
            assert relay.sent(0, true);
        }
        assert delivered.equals(to + " " + slot + " " + packet);
        System.out.println(packet);
    }

    private void moving() throws Exception {
        hear(a, -40, DIRECT);
        select(a);
        register(a, ROOT);
        accept(ROOT);
        char[] chars = new char[62];
        Arrays.fill(chars, 'F');
        String body = new String(chars) + "==";
        // Start on A, saturate the shared data queue, then leave while A's
        // first part is in flight. All four B frames must still arrive.
        for (int i = 0; i < 8; i++) client.send(i % 2, i % 2, body);
        client.releaseSlot(0);
        client.releaseSlot(0);
        for (int i = 0; i < 4; i++) {
            assert link.pending[0] == 0 && link.pending[1] == i;
            relay.write(0, link.pending);
            complete(0);
        }
        assert Arrays.equals(link.pending, new byte[]{(byte) 0xf1, 0});
        assert relay.write(0, link.pending) == null;
        assert !relay.offer(0, Frame.data(0, body));
        complete(0);
        for (int n = 0; n < 4; n++) for (int i = 0; i < 4; i++) {
            assert link.pending[0] == 1 && link.pending[1] == i;
            relay.write(0, link.pending);
            complete(0);
        }
        assert link.pending == null && relay.offer(1, Frame.data(1, body));
        client.releaseSlot(1);
        assert Arrays.equals(link.pending, new byte[]{(byte) 0xf1, 1});
        client.releaseSlot(1);
        assert relay.write(0, link.pending) == null;
        complete(0);
        assert !relay.offer(1, Frame.data(1, body)) && relay.next() == null;
        assert link.pending == null;
        client.releaseSlot(0);
        complete(6);
        assert link.closed && published == null;
        client.close();
    }

    private void exchange() throws Exception {
        BufferedReader input = new BufferedReader(new InputStreamReader(System.in, "US-ASCII"));
        hear(a, -40, BRANCH);
        hear(b, -80, DIRECT);
        select(a);
        register(a, HOP);
        accept(HOP);
        for (int round = 0; round < 2; round++) {
            for (int slot = 0; slot < 2; slot++) {
                transfer(slot, slot, input.readLine());
                transfer(Frame.DESK, slot, input.readLine());
            }
            if (round == 0) {
                assert "drop".equals(input.readLine());
                client.onConnectionStateChange(link, 0, 0);
                assert published == null && link.closed;
                System.out.println("offline");
                assert "resume".equals(input.readLine());
                SystemClock.advance(250);
                assert scanner.starts.size() == 1;
                register(b, ROOT);
                accept(ROOT);
                System.out.println("ready");
            }
        }
        assert paths == 2;
        client.close();
    }

    public static void main(String[] args) throws Exception {
        if (!AutoCentralTest.class.desiredAssertionStatus()) throw new AssertionError("Use -ea");
        Build.VERSION.SDK_INT = Integer.parseInt(args[0]);
        switch (args[1]) {
            case "trial": trial(); break;
            case "absent": new AutoCentralTest(true).absent(); break;
            case "swap": swap(); break;
            case "order":
                for (boolean reverse : new boolean[] {false, true}) {
                    new AutoCentralTest(true).order(reverse, -57, false);
                    new AutoCentralTest(true).order(reverse, -80, true);
                }
                new AutoCentralTest(false).ip();
                break;
            case "failures":
                new AutoCentralTest(true).refused();
                new AutoCentralTest(true).timeout();
                new AutoCentralTest(true).expired();
                new AutoCentralTest(true).cancelled();
                new AutoCentralTest(true).closedBeforeAck();
                break;
            case "move": new AutoCentralTest(true).moving(); break;
            case "exchange": new AutoCentralTest(true).exchange(); break;
            default: throw new AssertionError();
        }
    }
}
