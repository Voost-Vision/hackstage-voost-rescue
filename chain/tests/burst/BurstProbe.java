package ro.voost.mesh;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.le.ScanResult;
import android.content.Context;
import android.os.Build;
import android.os.SystemClock;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

// T1's outgoing Central and T2's protocol, on a simulated Android API 25 link.
// The host advances each write callback independently of offers and replies.
public final class BurstProbe implements Radio.Events {
    private final BleRelayProtocol<BluetoothDevice> relay = new BleRelayProtocol<>();
    private final BluetoothDevice peer = new BluetoothDevice();
    private final Central central;
    private final BluetoothGatt gatt;
    private boolean ready;
    private Frame dropped, written, returned;
    private int destination;

    private BurstProbe() throws IOException {
        Build.VERSION.SDK_INT = 25;
        SystemClock.advance(30000);
        Context context = new Context();
        central = new Central(context, UUID.fromString("63c31e12-0b15-4f20-99e9-2b473c4e6300"), this);
        central.start();
        context.manager.getAdapter().getBluetoothLeScanner().active.onScanResult(1, new ScanResult(peer));
        SystemClock.advance(750);
        gatt = peer.link;
        gatt.allowRead = false;
        central.onConnectionStateChange(gatt, 0, 2);
        central.onServicesDiscovered(gatt, 0);
        central.onDescriptorWrite(gatt, gatt.service.rx.cccd, 0);
        relay.connect(peer);
        check(relay.subscribe(peer, true));
        check(complete() == null && ready && relay.mask() == 7);
    }

    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("Secvență BLE neașteptată");
    }

    @Override public void status(int mask, int count, String state) {
        check("dial".equals(state) || ("ready".equals(state) && mask == 7));
        ready = "ready".equals(state);
    }

    @Override public void trace(String event, String code, Frame frame) {
        if ("error".equals(event)) throw new AssertionError(code);
        if ("drop".equals(event)) {
            check("queue_full".equals(code) && frame != null && dropped == null);
            dropped = frame;
        }
        if ("write".equals(event)) {
            check("ok".equals(code) && frame != null && written == null);
            written = frame;
        }
    }

    @Override public void packet(int port, int slot, String packet) {
        check(returned == null);
        destination = port;
        try {
            returned = Frame.data(slot, packet);
        } catch (IOException e) {
            throw new AssertionError(e);
        }
    }

    private String offer(int port, int slot, String packet) {
        dropped = null;
        central.send(port, slot, packet);
        if (dropped == null) return "offered";
        check(dropped.slot == slot && packet.equals(dropped.packet));
        return "queue_full";
    }

    private Frame complete() throws IOException {
        byte[] part = gatt.pending;
        check(part != null);
        gatt.pending = null;
        Frame frame = relay.write(peer, part);
        central.onCharacteristicWrite(gatt, gatt.service.tx, 0);
        return frame;
    }

    private String advancePart() throws IOException {
        written = returned = null;
        Frame frame = complete();
        check((written == null) == (frame == null));
        if (frame == null) return "part";
        check(written.slot == frame.slot && written.packet.equals(frame.packet));

        // In loop mode T2 turns the frame around. Drain notifications immediately
        // so only the writes from T1 to T2 can be the bottleneck.
        int target = frame.destination(relay.sendingPort(peer));
        check(relay.offer(target, frame));
        for (int i = 0; i < 4; i++) {
            BleRelayProtocol.Notification<BluetoothDevice> note = relay.next();
            check(note.device == peer && note.value[1] == i);
            gatt.service.rx.setValue(note.value);
            central.onCharacteristicChanged(gatt, gatt.service.rx);
            check(relay.sent(peer, true));
        }
        check(returned != null && destination == target && relay.next() == null);
        return destination + " " + returned.slot + " " + returned.packet;
    }

    public static void main(String[] args) throws IOException {
        BurstProbe link = new BurstProbe();
        long start = SystemClock.uptimeMillis();
        BufferedReader input = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.US_ASCII));
        String line;
        while ((line = input.readLine()) != null) {
            String[] fields = line.split(" ");
            long elapsed = SystemClock.uptimeMillis() - start;
            long time = Long.parseLong(fields[0]);
            check(time >= elapsed);
            SystemClock.advance(time - elapsed);
            if ("part".equals(fields[1])) System.out.println(link.advancePart());
            else {
                check("offer".equals(fields[1]));
                System.out.println(link.offer(Integer.parseInt(fields[2]), Integer.parseInt(fields[3]), fields[4]));
            }
        }
        check(link.gatt.pending == null);
        link.central.close();
    }
}
