package ro.voost.mesh;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.content.Context;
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

        private int submit(byte[] value) {
            assert !closed && pending == null && !descriptor : "Scrieri simultane sau după închidere";
            assert refused == null || Arrays.equals(refused, value) : "S-a schimbat scrierea în așteptare";
            calls++;
            int status = results.isEmpty() ? 0 : results.removeFirst();
            if (status == 0) accepted++;
            refused = status == BUSY ? value.clone() : null;
            return status;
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

    public static void main(String[] args) throws Exception {
        if (!Stability.class.desiredAssertionStatus()) throw new AssertionError("Folosește -ea");
        if ("transient".equals(args[0])) transientBusy();
        else throw new AssertionError(args[0]);
    }
}
