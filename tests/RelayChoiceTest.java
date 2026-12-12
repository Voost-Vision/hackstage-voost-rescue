package ro.voost.mesh;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.content.Context;
import android.os.Build;
import android.os.HandlerThread;
import android.os.SystemClock;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

// Android callbacks and elapsed time are simulated. The channel, relay protocol,
// scanner selection, operation deadlines and GATT callbacks under test are real.
public final class RelayChoiceTest implements Radio.Events {
    private static final String REQUEST = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789==";
    private static final String REPLY = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ01234567+/==";
    private final Context context = new Context();
    private final BluetoothLeScanner scanner = context.manager.getAdapter().getBluetoothLeScanner();
    private final BluetoothDevice first = new BluetoothDevice(), second = new BluetoothDevice();
    private final int role;
    private final Central client;
    private final List<String> statuses = new ArrayList<>();
    private final List<Integer> signals = new ArrayList<>();
    private boolean signalUnavailable;
    private BleRelayProtocol<Integer> relay;
    private BluetoothGatt link;
    private String notification;
    private int expectedPort, expectedSlot;

    @Override public void status(int mask, int count, String state) {
        assert mask == ("ready".equals(state) ? (role == Frame.COMBINED ? 7 : 1 << role) : 0);
        statuses.add(state);
    }

    @Override public void packet(int port, int slot, String packet) {
        assert port == expectedPort && slot == expectedSlot;
        notification = packet;
    }

    @Override public void signal(int dbm) {
        assert role == Frame.COMBINED && !link.closed && HandlerThread.current;
        assert "ready".equals(statuses.get(statuses.size() - 1));
        if (signalUnavailable) throw new IllegalStateException();
        signals.add(dbm);
    }

    private RelayChoiceTest(int role) throws Exception {
        SystemClock.advance(30000);
        this.role = role;
        client = Build.VERSION.SDK_INT < 31
                ? new Central(context, UUID.fromString("63c31e12-0b15-4f20-99e9-2b473c4e6300"), this)
                : new Central(context, role, this);
        client.start();
        ScanCallback initial = scanner.active;
        initial.onScanResult(1, new ScanResult(first));
        initial.onScanResult(1, new ScanResult(second)); // late result from stopped scan
        assert second.link == null;
        if (Build.VERSION.SDK_INT < 26) {
            assert first.link == null && scanner.active == null;
            SystemClock.advance(750);
        }
        register(first);
    }

    private void register(BluetoothDevice device) throws Exception {
        link = device.link;
        assert link != null && !link.closed && scanner.active == null;
        client.onConnectionStateChange(link, 0, 2);
        client.onServicesDiscovered(link, 0);
        client.onDescriptorWrite(link, link.service.rx.cccd, 0);
        relay = new BleRelayProtocol<>();
        relay.connect(0);
        relay.subscribe(0, true);
        if (role == Frame.COMBINED) {
            SystemClock.advance(200);
            client.onReadRemoteRssi(link, -33, 0); // unsolicited before registration
            assert link.reads == 0;
        }
        assert complete() == null;
        assert relay.port(0) == role && "ready".equals(statuses.get(statuses.size() - 1));
    }

    private Frame complete() throws Exception {
        byte[] value = link.pending;
        link.pending = null;
        Frame frame = relay.write(0, value);
        client.onCharacteristicWrite(link, link.service.tx, 0);
        return frame;
    }

    private String send(String packet) throws Exception {
        int slot = role == 1 ? 1 : 0;
        return send(role == Frame.COMBINED ? 0 : role, slot, packet);
    }

    private String send(int port, int slot, String packet) throws Exception {
        client.send(port, slot, packet);
        Frame frame = null;
        for (int i = 0; i < 4; i++) frame = complete();
        assert link.pending == null && frame != null && relay.sendingPort(0) == port;
        assert frame.slot == slot && packet.equals(frame.packet);
        return frame.packet;
    }

    private String receive(String reply) throws Exception {
        int port = role == Frame.COMBINED ? 0 : role;
        return receive(port, port, reply);
    }

    private String receive(int port, int slot, String reply) throws Exception {
        expectedPort = port;
        expectedSlot = slot;
        assert relay.offer(port, Frame.data(slot, reply));
        notification = null;
        for (int i = 0; i < 4; i++) {
            byte[] bytes = relay.next().value;
            if (Build.VERSION.SDK_INT >= 33) client.onCharacteristicChanged(link, link.service.rx, bytes);
            else {
                link.service.rx.setValue(bytes);
                client.onCharacteristicChanged(link, link.service.rx);
            }
            relay.sent(0, true);
        }
        assert reply.equals(notification);
        return notification;
    }

    private void retries(int count, String packet) throws Exception {
        for (int i = 0; i < count; i++) {
            SystemClock.advance(1500);
            send(packet);
        }
    }

    private void failover(BufferedReader host) throws Exception {
        String request = host.readLine();
        send(request);
        retries(4, request);
        assert scanner.active == null && notification == null;
        retries(1, request);
        if (scanner.active != null) {
            scanner.active.onScanResult(1, new ScanResult(first));
            scanner.active.onScanResult(1, new ScanResult(second));
        }
        assert !first.link.closed && second.link == null; // still waiting for the next retry
        SystemClock.advance(1500);
        client.send(role, role, request);
        assert first.link.closed && second.link != null : "După 9 s, alerta nu a ajuns la al doilea releu";
        register(second);
        client.onConnectionStateChange(first.link, 0, 0); // stale disconnect
        assert statuses.toString().equals("[dial, ready, dial, ready]");
        System.out.println(send(request)); // WebView resends on ready
        String reply = receive(host.readLine());
        System.out.println(reply);
        assert "verified".equals(host.readLine());
        client.confirmed(role, reply);

        retries(24, request);  // still waiting for the operator
        assert scanner.starts.size() == 2 && !second.link.closed;
        assert first.link.reads == 0 && second.link.reads == 0;
        System.out.println(send(request));
        System.out.println(receive(host.readLine()));
        client.close();
        assert second.link.closed;
    }

    private void single() throws Exception {
        SystemClock.advance(60000);
        assert scanner.starts.size() == 1 && scanner.active == null;
        send(REQUEST);
        SystemClock.advance(10000); // a stopped attempt does not start a search
        assert scanner.starts.size() == 1;
        send(REQUEST);
        ScanCallback probe = scanner.active;
        probe.onScanResult(1, new ScanResult(null)); // non-connectable
        probe.onScanResult(1, new ScanResult(first));
        SystemClock.advance(3000);
        assert scanner.active == null;
        probe.onScanResult(1, new ScanResult(second));
        retries(25, REQUEST);
        assert !first.link.closed && second.link == null && statuses.size() == 2;
        long last = -7000;
        for (long start : scanner.starts) {
            assert start - last >= 7000;
            last = start;
        }
        client.close();
    }

    private void lateVerdict() throws Exception {
        send(REQUEST);
        retries(5, REQUEST);
        String reply = receive(REPLY);
        scanner.active.onScanResult(1, new ScanResult(second));
        client.confirmed(role, reply);
        retries(20, REQUEST);
        assert scanner.starts.size() == 2 && !link.closed && second.link == null;
        client.close();
    }

    private void unverified() throws Exception {
        send(REQUEST);
        client.confirmed(role, REQUEST); // no matching BLE notification
        String reply = receive(REPLY);   // format alone is insufficient
        client.confirmed(1 - role, reply);
        retries(5, REQUEST);
        scanner.active.onScanResult(1, new ScanResult(second));
        SystemClock.advance(1500);
        client.send(role, role, REQUEST);
        assert first.link.closed;
        register(second);
        send(REQUEST);
        client.confirmed(role, reply);   // old connection
        retries(5, REQUEST);
        assert scanner.active != null;
        client.close();
        assert scanner.active == null;
        SystemClock.advance(30000);
        assert scanner.starts.size() == 3;
    }

    private void throttled() throws Exception {
        send(REQUEST);
        retries(5, REQUEST);
        scanner.active.onScanFailed(ScanCallback.SCAN_FAILED_SCANNING_TOO_FREQUENTLY);
        retries(19, REQUEST);
        assert scanner.starts.size() == 2 && statuses.size() == 2 && !link.closed;
        retries(1, REQUEST);
        assert scanner.starts.size() == 3;
        client.close();
        Central next = new Central(context, role, this);
        next.start();
        SystemClock.advance(6999);
        assert scanner.active == null;
        SystemClock.advance(1);
        assert scanner.active != null;
        next.close();
    }

    private void fixedRole() throws Exception {
        send(REQUEST);
        if (role == Frame.COMBINED) receive(REPLY);
        retries(24, REQUEST);
        assert scanner.starts.size() == 1 && !link.closed;
        assert link.reads == (role == Frame.COMBINED ? 1 : 0);
        client.close();
    }

    private void samples() throws Exception {
        SystemClock.advance(99);
        assert link.reads == 0 && signals.isEmpty();
        SystemClock.advance(1);
        assert link.reads == 1;
        client.onReadRemoteRssi(new BluetoothGatt(), -55, 0);
        if (Build.VERSION.SDK_INT < 26) HandlerThread.current = false;
        client.onReadRemoteRssi(link, -68, 0);
        if (!HandlerThread.current) {
            assert signals.isEmpty();
            HandlerThread.current = true;
            SystemClock.advance(0);
        }
        client.onReadRemoteRssi(link, -77, 0); // duplicate
        assert signals.toString().equals("[-68]");
        send(REQUEST);
        receive(REPLY);
        SystemClock.advance(30000);
        assert link.reads == 1; // no traffic, no polling

        receive(REPLY);
        for (int i = 0; i < 8; i++) client.send(0, 0, REQUEST);
        for (int i = 0; i < 32; i++) {
            SystemClock.advance(200);
            assert link.reads == 1;
            assert (complete() != null) == (i % 4 == 3);
        }
        SystemClock.advance(100);
        assert link.reads == 2;
        send(REQUEST); // no need to wait for RSSI
        retries(10, REQUEST);
        assert link.reads == 2 && !link.closed;
        client.onReadRemoteRssi(link, -91, 0); // stale even though still connected
        assert signals.size() == 1;
        receive(REPLY);
        SystemClock.advance(100);
        assert link.reads == 3;
        client.close();
        client.onReadRemoteRssi(link, -44, 0);
        assert link.closed && signals.size() == 1;
    }

    private void signalFailures() throws Exception {
        link.allowRead = false;
        SystemClock.advance(100);
        client.onReadRemoteRssi(link, -42, 0);
        link.allowRead = true;
        for (RuntimeException failure : new RuntimeException[] {new SecurityException(), new IllegalStateException()}) {
            link.readFailure = failure;
            SystemClock.advance(1000);
            send(REQUEST);
            SystemClock.advance(100);
        }
        link.readFailure = null;
        assert link.reads == 3 && signals.isEmpty();
        for (int dbm : new int[] {-42, 127, -128, 21, -127, 20}) {
            SystemClock.advance(1000);
            send(REQUEST);
            SystemClock.advance(100);
            client.onReadRemoteRssi(link, dbm, dbm == -42 ? 133 : 0);
        }
        assert link.reads == 9 && signals.toString().equals("[-127, 20]");
        assert statuses.toString().equals("[dial, ready]");
        signalUnavailable = true;
        SystemClock.advance(1000);
        send(REQUEST);
        SystemClock.advance(100);
        client.onReadRemoteRssi(link, -70, 0);
        signalUnavailable = false;
        SystemClock.advance(1000);
        send(REQUEST);
        SystemClock.advance(100);
        client.send(0, 0, REQUEST);
        client.onReadRemoteRssi(link, -65, 0);
        assert signals.get(2) == -65 && link.pending != null;
        SystemClock.advance(11999);
        assert !link.closed;
        SystemClock.advance(1); // a lost write still has its original deadline
        assert link.closed && statuses.toString().equals("[dial, ready, retry]");
        client.close();
    }

    private void cancelled() throws Exception {
        SystemClock.advance(50);
        client.onConnectionStateChange(link, 0, 0);
        SystemClock.advance(1000);
        assert link.closed && link.reads == 0 && signals.isEmpty();
        client.close();
    }

    private void combined(BufferedReader host) throws Exception {
        for (int round = 0; round < 2; round++) {
            SystemClock.advance(100);
            assert link.reads == 1;
            for (int slot = 0; slot < 2; slot++) {
                for (int from : new int[] {slot, Frame.DESK}) {
                    String packet = send(from, slot, host.readLine());
                    int to = from == Frame.DESK ? slot : Frame.DESK;
                    System.out.println(receive(to, slot, packet));
                }
            }
            if (round == 0) {
                client.onConnectionStateChange(link, 0, 0);
                assert link.closed;
                System.out.println("offline");
                assert "resume".equals(host.readLine());
                SystemClock.advance(7000);
                scanner.active.onScanResult(1, new ScanResult(second));
                if (Build.VERSION.SDK_INT < 26) SystemClock.advance(750);
                register(second);
            }
        }
        client.onReadRemoteRssi(first.link, -81, 0);
        client.onReadRemoteRssi(link, -60, 0);
        assert signals.toString().equals("[-60]");
        client.close();
    }

    private void queued() throws Exception {
        client.send(role, role, REQUEST);
        for (int i = 0; i < 6; i++) {
            // Each retry is queued before the previous last fragment completes.
            for (int j = 0; j < 3; j++) assert complete() == null;
            SystemClock.advance(1500);
            client.send(role, role, REQUEST);
            assert REQUEST.equals(complete().packet);
            if (i == 4) {
                assert scanner.active != null : "Coada nu se golește și clientul nu mai caută";
                scanner.active.onScanResult(1, new ScanResult(second));
            }
        }
        assert first.link.closed && second.link != null;
        register(second);
        send(REQUEST);
        client.close();
    }

    private void alternatives() throws Exception {
        send(REQUEST);
        retries(5, REQUEST);
        scanner.active.onScanResult(1, new ScanResult(second));
        SystemClock.advance(1500);
        client.send(role, role, REQUEST);
        register(second);
        send(REQUEST);
        retries(5, REQUEST);
        scanner.active.onScanResult(1, new ScanResult(first));
        retries(1, REQUEST); // wait for a new peer before trying the first again
        BluetoothDevice third = new BluetoothDevice();
        scanner.active.onScanResult(1, new ScanResult(third));
        SystemClock.advance(1500);
        client.send(role, role, REQUEST);
        assert second.link.closed;
        register(third);

        client.onConnectionStateChange(link, 0, 0);
        SystemClock.advance(7000);
        scanner.active.onScanResult(1, new ScanResult(first));
        SystemClock.advance(2000); // a former miss is now the only relay
        register(first);
        send(REQUEST);
        client.close();
    }

    private void newAlert() throws Exception {
        send(REQUEST);
        retries(5, REQUEST);
        ScanCallback previous = scanner.active;
        send(REPLY);
        previous.onScanResult(1, new ScanResult(second));
        retries(1, REPLY);
        assert second.link == null && !link.closed;
        client.close();
    }

    public static void main(String[] args) throws Exception {
        if (!RelayChoiceTest.class.desiredAssertionStatus()) throw new AssertionError("Folosește -ea");
        if (args.length > 0 && "signal".equals(args[0])) {
            Build.VERSION.SDK_INT = Integer.parseInt(args[1]);
            new RelayChoiceTest(Frame.COMBINED).cancelled();
            new RelayChoiceTest(Frame.COMBINED).samples();
            new RelayChoiceTest(Frame.COMBINED).signalFailures();
            new RelayChoiceTest(Frame.COMBINED).combined(new BufferedReader(new InputStreamReader(System.in, "US-ASCII")));
        } else if (args.length > 0) {
            int slot = Integer.parseInt(args[0]);
            Build.VERSION.SDK_INT = slot == 0 ? 31 : 33;
            new RelayChoiceTest(slot).failover(new BufferedReader(new InputStreamReader(System.in, "US-ASCII")));
        } else {
            new RelayChoiceTest(0).single();
            new RelayChoiceTest(1).lateVerdict();
            new RelayChoiceTest(0).unverified();
            new RelayChoiceTest(0).throttled();
            new RelayChoiceTest(1).queued();
            new RelayChoiceTest(0).alternatives();
            new RelayChoiceTest(1).newAlert();
            new RelayChoiceTest(Frame.DESK).fixedRole();
            new RelayChoiceTest(Frame.COMBINED).fixedRole();
            Build.VERSION.SDK_INT = 25;
            new RelayChoiceTest(Frame.COMBINED).fixedRole();
            // The participant APK must still refuse scanning on this OS.
            Context context = new Context();
            List<String> states = new ArrayList<>();
            Central ordinary = new Central(context, 0, new Radio.Events() {
                public void status(int mask, int count, String state) { states.add(state); }
                public void packet(int port, int slot, String packet) { throw new AssertionError(); }
            });
            ordinary.start();
            assert states.size() == 1 && "unsupported".equals(states.get(0));
            assert context.manager.getAdapter().getBluetoothLeScanner().starts.isEmpty();
        }
    }
}
