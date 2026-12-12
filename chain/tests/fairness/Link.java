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

// Exercise one Central across disconnect, retry, registration and stale callbacks.
// The host supplies the simulated clock and completes one fragment per step.
public final class Link implements Radio.Events {
    private final Context context = new Context();
    private final BluetoothDevice peer = new BluetoothDevice();
    private final BleRelayProtocol<BluetoothDevice> server = new BleRelayProtocol<>();
    private final Central client = new Central(context,
        UUID.fromString("63c31e12-0b15-4f20-99e9-2b473c4e6300"), this);
    private BluetoothGatt link;
    private String state, drop, output;
    private Frame written;

    @Override public void status(int mask, int count, String value) {
        assert mask == ("ready".equals(value) ? 7 : 0);
        state = value;
    }

    @Override public void trace(String event, String code, Frame frame) {
        if ("error".equals(event)) throw new AssertionError(code);
        if ("drop".equals(event)) {
            assert drop == null && "queue_full".equals(code);
            drop = code;
        }
        if ("write".equals(event)) {
            assert written == null && "ok".equals(code);
            written = frame;
        }
    }

    @Override public void packet(int port, int slot, String packet) {
        assert output == null;
        output = port + " " + slot + " " + packet;
    }

    private void connect() throws IOException {
        assert "dial".equals(state);
        context.manager.getAdapter().getBluetoothLeScanner().active.onScanResult(1, new ScanResult(peer));
        SystemClock.advance(750);
        BluetoothGatt old = link;
        link = peer.link;
        assert link != null && link != old;
        link.allowRead = false;
        client.onConnectionStateChange(link, 0, 2);
        client.onServicesDiscovered(link, 0);
        client.onDescriptorWrite(link, link.service.rx.cccd, 0);
        server.connect(peer);
        if (!server.subscribe(peer, true) || write() != null) throw new AssertionError("Abonare");
        assert server.mask() == 7 && "ready".equals(state);
        if (old != null) {
            client.onCharacteristicWrite(old, old.service.tx, 0);
            client.onConnectionStateChange(old, 0, 0);
            assert "ready".equals(state) && link.pending == null;
        }
    }

    private Frame write() throws IOException {
        byte[] value = link.pending;
        assert value != null;
        link.pending = null;
        Frame result = server.write(peer, value);
        client.onCharacteristicWrite(link, link.service.tx, 0);
        return result;
    }

    private String step() throws IOException {
        written = null;
        Frame frame = write();
        if (frame == null) {
            assert written == null;
            return "part";
        }
        assert written.slot == frame.slot && written.packet.equals(frame.packet);
        int target = frame.destination(server.sendingPort(peer));
        if (!server.offer(target, frame)) throw new AssertionError("Retur refuzat");
        output = null;
        for (int i = 0; i < 4; i++) {
            BleRelayProtocol.Notification<BluetoothDevice> part = server.next();
            assert part.device == peer && part.value[1] == i;
            link.service.rx.setValue(part.value);
            client.onCharacteristicChanged(link, link.service.rx);
            if (!server.sent(peer, true)) throw new AssertionError("Notificare refuzată");
        }
        assert output != null && server.next() == null;
        return output;
    }

    private String execute(long time, String[] fields) throws IOException {
        // There are no transport commands during the outage. Allow for the
        // controller's scan-to-connect wait before the specified ready time.
        boolean reconnect = fields[1].equals("up");
        long dt = time - SystemClock.uptimeMillis() - (reconnect ? 750 : 0);
        assert dt >= 0;
        SystemClock.advance(dt);
        switch (fields[1]) {
            case "down":
                server.disconnect(peer);
                client.onConnectionStateChange(link, 0, 0);
                assert link.closed && "retry".equals(state) && server.mask() == 0;
                return "offline";
            case "up":
                connect();
                return state;
            case "part":
                return step();
            case "offer":
                drop = null;
                client.send(Integer.parseInt(fields[2]), Integer.parseInt(fields[3]), fields[4]);
                return drop == null ? "offered" : drop;
            default:
                throw new AssertionError(fields[1]);
        }
    }

    private void run() throws IOException {
        SystemClock.advance(30000);
        client.start();
        connect();
        long epoch = SystemClock.uptimeMillis();
        BufferedReader input = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.US_ASCII));
        for (String line; (line = input.readLine()) != null;) {
            String[] fields = line.split(" ");
            System.out.println(execute(epoch + Long.parseLong(fields[0]), fields));
        }
        assert link.pending == null && "ready".equals(state);
        client.close();
    }

    public static void main(String[] args) throws IOException {
        if (!Link.class.desiredAssertionStatus()) throw new AssertionError("Use -ea");
        Build.VERSION.SDK_INT = 25;
        new Link().run();
    }
}
