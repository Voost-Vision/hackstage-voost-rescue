package ro.voost.mesh;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.ParcelUuid;
import android.os.SystemClock;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

// Virtual clock and GATT submissions. Only accepted writes reach the relay.
public final class Stability implements Radio.Events {
    private static final int BUSY = 201;
    private static final String SOS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789==";
    private static final String FIX = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ==";
    private static final ScanRecord ROOT = new ScanRecord(Arrays.asList(
        new ParcelUuid(UUID.fromString("63c31e00-0b15-4f20-99e9-2b473c4e6300")),
        new ParcelUuid(UUID.fromString("56524d72-0000-0001-0000-000000000000"))));

    private static final class Gatt extends BluetoothGatt {
        final ArrayDeque<Integer> results = new ArrayDeque<>();
        int calls, accepted;
        boolean descriptor;
        byte[] refused;
        RuntimeException failure;

        private int submit(byte[] value) {
            assert !closed && pending == null && !descriptor : "Scrieri simultane sau după închidere";
            assert refused == null || Arrays.equals(refused, value) : "S-a schimbat scrierea în așteptare";
            calls++;
            if (failure != null) throw failure;
            int status = results.isEmpty() ? 0 : results.removeFirst();
            if (status == 0) accepted++;
            refused = status == BUSY ? value.clone() : null;
            return status;
        }

        @Override public boolean writeDescriptor(BluetoothGattDescriptor target) {
            return writeDescriptor(target, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE) == 0;
        }

        @Override public int writeDescriptor(BluetoothGattDescriptor target, byte[] value) {
            assert target == service.rx.cccd && Arrays.equals(value, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
            int status = submit(value);
            descriptor = status == 0;
            return status;
        }

        @Override public int writeCharacteristic(BluetoothGattCharacteristic target, byte[] value, int type) {
            assert target == service.tx && type == BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT;
            int status = submit(value);
            if (status == 0) pending = value.clone();
            return status;
        }
    }

    private static final class Peer extends BluetoothDevice {
        @Override public BluetoothGatt connectGatt(Context c, boolean auto, BluetoothGattCallback callback,
                                                   int transport, int phy, Handler worker) {
            assert link == null || link.closed;
            return link = new Gatt();
        }
    }

    private final Context context = new Context();
    private final BluetoothLeScanner scanner = context.manager.getAdapter().getBluetoothLeScanner();
    private final Peer first = new Peer(), second = new Peer();
    private final List<String> statuses = new ArrayList<>();
    private final Central phone;
    private final int slot;
    private Gatt link;
    private BleRelayProtocol<Integer> relay;
    private String notification;

    Stability(int slot) {
        SystemClock.advance(30000);
        this.slot = slot;
        phone = new Central(context, slot, this);
        phone.requireDeskPath(0);
        phone.start();
        hear(first);
        connect(first);
    }

    @Override public void status(int mask, int count, String state) {
        assert mask == ("ready".equals(state) ? 1 << slot : 0);
        statuses.add(state);
    }

    @Override public void packet(int port, int target, String packet) {
        assert port == slot && target == slot;
        notification = packet;
    }

    private void hear(Peer peer) {
        assert scanner.active != null;
        scanner.active.onScanResult(1, new ScanResult(peer, ROOT, -50));
    }

    private void connect(Peer peer) {
        link = (Gatt) peer.link;
        assert link != null && !link.closed && scanner.active == null;
        relay = new BleRelayProtocol<>(new byte[] {0x72, 0, 0, 0, 1});
        relay.connect(slot);
        phone.onConnectionStateChange(link, 0, 2);
    }

    private void subscribed() {
        assert link.descriptor;
        link.descriptor = false;
        assert relay.subscribe(slot, true);
        phone.onDescriptorWrite(link, link.service.rx.cccd, 0);
    }

    private Frame written() throws Exception {
        assert link.pending != null;
        Frame frame = relay.write(slot, link.pending);
        link.pending = null;
        phone.onCharacteristicWrite(link, link.service.tx, 0);
        return frame;
    }

    private boolean available() {
        for (int ms = 0; ms < 1000 && link.refused != null && !link.closed; ms++) SystemClock.advance(1);
        assert link.closed || link.refused == null : "Scriere blocată";
        return !link.closed;
    }

    private boolean register() throws Exception {
        phone.onServicesDiscovered(link, 0);
        if (!available()) return false;
        subscribed();
        if (!available()) return false;
        assert Arrays.equals(link.pending, new byte[] {(byte) 0xf0, (byte) slot});
        assert written() == null && relay.port(slot) == slot;
        assert "ready".equals(statuses.get(statuses.size() - 1));
        return true;
    }

    private boolean drain(String packet) throws Exception {
        for (int part = 0; part < 4; part++) {
            if (!available()) return false;
            assert link.pending != null && link.pending[0] == slot && link.pending[1] == part;
            Frame frame = written();
            if (part < 3) assert frame == null;
            else assert frame != null && frame.slot == slot && frame.packet.equals(packet);
        }
        return true;
    }

    private static void transientBusy() throws Exception {
        int lost = 0;
        for (int index = 0; index < 10; index++) {
            Stability t = new Stability(index % 2);
            for (int i = 0; i < index; i++) t.link.results.add(0);
            t.link.results.add(BUSY);
            long start = SystemClock.uptimeMillis();
            if (t.register()) {
                t.phone.send(t.slot, t.slot, SOS);
                t.phone.send(t.slot, t.slot, FIX);
                if (t.drain(SOS)) t.drain(FIX);
            }
            if (t.link.closed) lost++;
            else {
                assert t.link.accepted == 10 && t.link.calls == 11 && t.link.pending == null;
                assert t.statuses.equals(Arrays.asList("dial", "ready")) && t.scanner.starts.size() == 1;
                assert SystemClock.uptimeMillis() - start == 50;
            }
            t.phone.close();
        }
        System.out.println("Deconectări la un singur refuz temporar · " + lost + "/10");
        assert lost == 0;
    }

    private void failure(String state, int calls) {
        assert link.closed && link.calls == calls;
        assert statuses.get(statuses.size() - 1).equals(state);
        SystemClock.advance(1000);
        assert link.calls == calls && scanner.starts.size() == 1;
        phone.close();
    }

    private static void refusals() throws Exception {
        for (int result : new int[] {6, 200, 999}) {
            Stability t = new Stability(0);
            assert t.register();
            t.link.results.add(result);
            t.phone.send(0, 0, SOS);
            t.failure(result == 6 ? "permission" : "retry", 3);
        }
        for (RuntimeException error : new RuntimeException[] {new SecurityException(), new IllegalStateException()}) {
            Stability t = new Stability(0);
            assert t.register();
            t.link.results.add(BUSY);
            t.phone.send(0, 0, SOS);
            t.link.failure = error;
            SystemClock.advance(50);
            t.failure(error instanceof SecurityException ? "permission" : "retry", 4);
        }
        // A callback with the same number is a failure of an accepted operation.
        Stability t = new Stability(1);
        assert t.register();
        t.phone.send(1, 1, SOS);
        t.phone.onCharacteristicWrite(t.link, t.link.service.tx, BUSY);
        t.failure("retry", 3);

        for (int role : new int[] {Frame.DESK, Frame.COMBINED}) {
            t = new Stability(role);
            t.link.results.add(BUSY);
            t.phone.onServicesDiscovered(t.link, 0);
            t.failure("retry", 1);
        }
        Build.VERSION.SDK_INT = 31;
        t = new Stability(0);
        assert t.register();
        t.link.results.add(BUSY); // the old overload only returns false
        t.phone.send(0, 0, SOS);
        t.failure("retry", 3);
    }

    private void deadline(boolean exhaust) throws Exception {
        assert register();
        link.results.addAll(Arrays.asList(BUSY, BUSY, BUSY, exhaust ? BUSY : 0));
        phone.send(slot, slot, SOS);
        int calls = 3;
        for (int delay : new int[] {50, 100, 200}) {
            SystemClock.advance(delay - 1);
            assert !link.closed && link.calls == calls && link.pending == null;
            phone.onCharacteristicWrite(link, link.service.tx, 0); // unsolicited while refused
            assert link.calls == calls && link.pending == null;
            SystemClock.advance(1);
            assert link.calls == ++calls;
        }
        if (exhaust) {
            assert link.accepted == 2;
            failure("retry", 6);
            return;
        }
        assert link.accepted == 3 && link.pending[1] == 0;
        // The accepted write never completes. The original timer still owns it.
        SystemClock.advance(12000 - 350 - 1);
        assert !link.closed && link.calls == 6;
        SystemClock.advance(1);
        assert link.closed && link.calls == 6;
        SystemClock.advance(1500);
        hear(second);
        reconnect(second);
    }

    private void reconnect(Peer peer) throws Exception {
        Gatt stale = link;
        connect(peer);
        assert register() && link.pending == null;
        phone.send(slot, slot, SOS);
        phone.onDescriptorWrite(stale, stale.service.rx.cccd, 0);
        phone.onCharacteristicWrite(stale, stale.service.tx, 0);
        phone.onConnectionStateChange(stale, 0, 0);
        assert drain(SOS) && link.pending == null && link.calls == 6;
        assert statuses.equals(Arrays.asList("dial", "ready", "retry", "dial", "ready"));
        phone.close();
    }

    private void interrupted(boolean stop) throws Exception {
        assert register();
        link.results.addAll(Arrays.asList(0, BUSY));
        phone.send(slot, slot, SOS);
        phone.send(slot, slot, FIX);
        assert written() == null && link.refused != null;
        if (stop) phone.close();
        else phone.onConnectionStateChange(link, 0, 0);
        SystemClock.advance(6999);
        assert link.closed && link.calls == 4 && scanner.active == null;
        SystemClock.advance(1);
        if (stop) {
            assert scanner.active == null && statuses.size() == 2;
            return;
        }
        assert scanner.starts.get(1) - scanner.starts.get(0) == 7000;
        hear(first);
        SystemClock.advance(1999);
        assert first.link == link; // leave time for a new relay
        SystemClock.advance(1);
        reconnect(first);
    }

    private void renew() throws Exception {
        assert register();
        for (int n = 0; n < 8; n++) {
            String packet = n % 2 == 0 ? SOS : FIX;
            phone.send(slot, slot, packet);
            assert drain(packet);
            SystemClock.advance(1500);
        }
        // Silence reached 12 s. Both the renewal and the subsequent first
        // fragment are initially refused. They must serialize in this order.
        link.results.addAll(Arrays.asList(BUSY, 0, BUSY, 0));
        phone.send(slot, slot, SOS);
        phone.send(slot, slot, FIX);
        assert link.refused != null && link.calls == 35;
        phone.onDescriptorWrite(link, link.service.rx.cccd, 0);
        assert available() && link.descriptor;
        subscribed();
        assert link.pending == null && link.refused != null;
        assert drain(SOS) && drain(FIX);
        assert link.calls == 45 && link.accepted == 43 && statuses.size() == 2;
        phone.close();
    }

    private void alternative(boolean verified) throws Exception {
        assert register();
        phone.send(slot, slot, SOS);
        assert drain(SOS);
        SystemClock.advance(7500);
        link.results.add(BUSY);
        phone.send(slot, slot, FIX);
        assert link.refused != null && scanner.active != null;
        hear(second);

        // A notification alone must not cancel the switch. Model the host's
        // verdict here. The separate route test runs the actual Mesh endpoints.
        assert relay.offer(slot, Frame.data(slot, SOS));
        for (int n = 0; n < 4; n++) {
            phone.onCharacteristicChanged(link, link.service.rx, relay.next().value);
            assert relay.sent(slot, true);
        }
        assert SOS.equals(notification);
        phone.confirmed(verified ? slot : 1 - slot, notification);
        phone.send(slot, slot, SOS);
        assert drain(FIX);
        if (verified) {
            assert !link.closed && second.link == null;
        } else {
            assert link.closed;
            connect(second);
            assert register() && link.pending == null;
            phone.send(slot, slot, SOS);
        }
        assert drain(SOS) && scanner.starts.size() == 2;
        phone.close();
    }

    private void scanAfter(int ms) {
        SystemClock.advance(ms - 1);
        assert scanner.active == null;
        SystemClock.advance(1);
        assert scanner.active != null;
    }

    private void discoveryFailed(Peer peer, int ms) {
        connect(peer);
        SystemClock.advance(ms);
        phone.onServicesDiscovered(link, 1);
        assert link.closed && link.calls == 0;
    }

    private void rediscovery() throws Exception {
        assert register();
        for (int outage = 0; outage < 2; outage++) {
            phone.onConnectionStateChange(link, 0, 0);
            scanAfter(outage == 0 ? 7000 : 5000);
            for (int attempt = 1; attempt <= 3; attempt++) {
                hear(first);
                SystemClock.advance(2000);
                discoveryFailed(first, 5000);
                scanAfter(slot == 1 && attempt == 2 ? 3000 : 1500);
            }
            hear(first);
            SystemClock.advance(2000);
            connect(first);
            assert register();
        }
        phone.close();
    }

    private void beforeRegistration() throws Exception {
        // First failure at 5 s. A new identity on every scan removes the
        // wait for a known peer. Fast failures hit the scan limit as well.
        int extra = slot == 1 ? 1000 : 0;
        for (int ms : new int[] {5000, 100, 6000}) {
            SystemClock.advance(ms);
            phone.onServicesDiscovered(link, 1);
            assert link.closed && link.calls == 0;
            scanAfter(Math.max(1500, 7000 - ms) + extra);
            extra = 0;
            Peer fresh = new Peer();
            hear(fresh);
            connect(fresh);
        }
        assert register();
        phone.send(slot, slot, SOS);
        assert drain(SOS);
        phone.close();
    }

    private void coldAlternative() throws Exception {
        Gatt stale = link;
        phone.onServicesDiscovered(link, 0);
        assert link.descriptor;
        // A subscription error must not trigger the discovery offset.
        phone.onDescriptorWrite(link, link.service.rx.cccd, 1);
        scanAfter(7000);
        hear(first); // known, retained as a fallback
        scanner.active.onScanResult(1, new ScanResult(second, ROOT, -75));
        SystemClock.advance(180);
        discoveryFailed(second, 5000);
        SystemClock.advance(249);
        assert first.link == stale;
        SystemClock.advance(1);
        connect(first);
        phone.onServicesDiscovered(stale, 0);
        assert link.calls == 0;
        // The fresh alternative did not consume the one cold rescan.
        SystemClock.advance(5000);
        phone.onServicesDiscovered(link, 1);
        scanAfter(2500);
        Peer fresh = new Peer();
        hear(fresh);
        connect(fresh);
        assert register();
        SystemClock.advance(10000);
        assert scanner.starts.size() == 3 && !link.closed;
        phone.close();
    }

    private void coldThrottle() {
        SystemClock.advance(12000); // no discovery callback
        assert link.closed;
        scanAfter(2500);
        scanner.active.onScanFailed(ScanCallback.SCAN_FAILED_SCANNING_TOO_FREQUENTLY);
        scanAfter(30000);
        hear(second);
        discoveryFailed(second, 5000);
        phone.close();
        SystemClock.advance(30000);
        assert scanner.starts.size() == 3 && scanner.active == null;
    }

    private void changedPeer() throws Exception {
        assert register();
        phone.onConnectionStateChange(link, 0, 0);
        scanAfter(7000);
        hear(second);
        discoveryFailed(second, 6000);
        scanAfter(1500);
        Peer third = new Peer();
        hear(third);
        discoveryFailed(third, 5000);
        // A's 1500 ms wait is extended by the 7000 ms scan interval.
        scanAfter(slot == 1 ? 3000 : 2000);
        hear(third);
        SystemClock.advance(2000);
        connect(third);
        assert register();
        phone.close();
    }

    private void recentPeer() throws Exception {
        assert register();
        phone.onConnectionStateChange(link, 0, 0);
        scanAfter(7000);
        hear(second);
        discoveryFailed(second, 6000);
        scanAfter(1500);

        // Both have failed. Try the oldest first. The other offer is still
        // fresh when discovery fails a second time in this session.
        Gatt other = link;
        hear(first);
        hear(second);
        SystemClock.advance(2000);
        discoveryFailed(first, 3000);
        SystemClock.advance(249);
        assert second.link == other;
        SystemClock.advance(1);
        connect(second);
        assert register() && scanner.starts.size() == 3;
        phone.close();
    }

    public static void main(String[] args) throws Exception {
        if (!Stability.class.desiredAssertionStatus()) throw new AssertionError("Folosește -ea");
        switch (args[0]) {
            case "transient": transientBusy(); break;
            case "refused": refusals(); break;
            case "deadline":
                new Stability(0).deadline(true);
                new Stability(1).deadline(false);
                break;
            case "disconnect":
                new Stability(0).interrupted(true);
                new Stability(1).interrupted(false);
                break;
            case "renew": new Stability(1).renew(); break;
            case "alternative":
                new Stability(0).alternative(true);
                new Stability(1).alternative(false);
                break;
            case "cold":
                new Stability(0).beforeRegistration();
                new Stability(1).beforeRegistration();
                break;
            case "fallback":
                new Stability(1).coldAlternative();
                new Stability(1).coldThrottle();
                break;
            case "rediscovery":
                new Stability(0).rediscovery();
                new Stability(1).rediscovery();
                new Stability(1).recentPeer();
                break;
            case "rotated":
                new Stability(0).changedPeer();
                new Stability(1).changedPeer();
                break;
            default: throw new AssertionError(args[0]);
        }
    }
}
