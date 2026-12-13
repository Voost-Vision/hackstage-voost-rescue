package ro.voost.lab.route;

import android.bluetooth.*;
import android.bluetooth.le.*;
import android.content.Context;
import android.os.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;

// A JVM stand-in for the disk writer only. Compare the real relay events to
// the C log by SHA-256 without sending a frame or key to a device.
final class TraceLog {
    final int node;
    TraceLog(Context context, int node, int size, String mode) { this.node = node; }

    void record(String side, String event, String code, int port, Frame f) {
        if (f == null) return;
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(f.packet.getBytes(StandardCharsets.US_ASCII));
            System.out.println(node + " " + side + " " + event + " " + code + " " + port + " " + f.slot
                    + " " + HexFormat.of().formatHex(hash, 0, 8));
        } catch (GeneralSecurityException err) { throw new AssertionError(err); }
    }
}

// One real lab Relay per intermediate node, with simulated BLE callbacks.
public final class Bridge extends Context {
    private static final ArrayDeque<byte[]> radio = new ArrayDeque<>();
    private static BufferedReader output;
    private static PrintWriter input;
    private final BluetoothDevice previous = new BluetoothDevice(), next = new BluetoothDevice();
    private final Relay relay;
    private final Bridge parent;
    private final BluetoothGattServer server;
    private int id;

    private static BluetoothGattService mac() throws IOException {
        String[] service = output.readLine().split(" ");
        String[] chars = output.readLine().split(" ");
        BluetoothGattService end = new BluetoothGattService(UUID.fromString(service[1]), 0);
        assert !end.getUuid().equals(Plan.ENTRY);
        end.addCharacteristic(new BluetoothGattCharacteristic(UUID.fromString(chars[1]), 10, 17));
        end.addCharacteristic(new BluetoothGattCharacteristic(UUID.fromString(chars[2]), 16, 0));
        end.output.addDescriptor(new BluetoothGattDescriptor(
                UUID.fromString("00002902-0000-1000-8000-00805f9b34fb"), 17));
        return end;
    }

    private Bridge(int node, int size, Bridge parent) throws IOException {
        this.parent = parent;
        // Both virtual devices in the same JVM share the project's scan limiter.
        if (parent != null) SystemClock.advance(7000);
        Plan plan = Plan.parse("fixed:" + node + ":" + size);
        relay = new Relay(this, plan, new Handler(new HandlerThread("main")), () -> {});
        relay.start();
        BluetoothGattService target = parent == null ? mac() : parent.server.service;
        BluetoothLeScanner scanner = manager.getAdapter().getBluetoothLeScanner();
        assert scanner.service.equals(target.getUuid()) && manager.server == null;
        scanner.active.onScanResult(1, new ScanResult(next));
        SystemClock.advance(1350);
        BluetoothGatt gatt = next.link;
        gatt.service = target;
        next.callback.onConnectionStateChange(gatt, 0, 2);
        next.callback.onServicesDiscovered(gatt, 0);
        assert gatt.read && !gatt.subscribed;
        next.callback.onCharacteristicRead(gatt, target.input, new byte[]{1}, 0);
        assert gatt.subscribed && gatt.pending == null;
        next.callback.onDescriptorWrite(gatt, target.output.cccd, 0);
        assert Arrays.equals(gatt.pending, new byte[]{(byte)0xf0, 4}) && manager.server == null;
        forward();
        server = manager.server;
        server.callback.onServiceAdded(0, server.service);
        BluetoothLeAdvertiser advertiser = manager.getAdapter().getBluetoothLeAdvertiser();
        assert advertiser.main.uuids.equals(List.of(plan.service(node)));
        advertiser.callback.onStartSuccess(null);
        server.clients.add(previous);
        server.callback.onConnectionStateChange(previous, 0, 2);
        server.callback.onDescriptorWriteRequest(previous, ++id, server.service.output.cccd,
                false, true, 0, new byte[]{1, 0});
        assert server.lastStatus == 0;
    }

    private void write(byte[] value) throws IOException {
        server.callback.onCharacteristicWriteRequest(previous, ++id, server.service.input, false, true, 0, value);
        assert server.lastId == id && server.lastStatus == 0;
        forward();
    }

    private void forward() throws IOException {
        BluetoothGatt gatt = next.link;
        while (gatt.pending != null) {
            if (parent != null) parent.write(gatt.pending);
            else {
                input.println(HexFormat.of().formatHex(gatt.pending));
                String result = output.readLine();
                assert "att 0".equals(result);
                for (String line; !(line = output.readLine()).equals("done"); ) {
                    assert line.startsWith("value ");
                    radio.add(HexFormat.of().parseHex(line.substring(6)));
                }
            }
            gatt.pending = null;
            next.callback.onCharacteristicWrite(gatt, gatt.service.input, 0);
        }
    }

    private byte[] pull() {
        while (server.pending == null) {
            byte[] value = parent != null ? parent.pull() : radio.poll();
            if (value == null) return null;
            next.callback.onCharacteristicChanged(next.link, next.link.service.output, value);
        }
        assert server.pending == previous;
        byte[] part = server.part;
        server.pending = null;
        server.callback.onNotificationSent(previous, 0);
        return part;
    }

    public static void main(String[] args) throws Exception {
        Build.VERSION.SDK_INT = 37;
        int n = Integer.parseInt(args[2]), pick = Integer.parseInt(args[3]);
        boolean lose = Boolean.parseBoolean(args[4]);
        Process c = new ProcessBuilder(args[0], "fixed:" + n + ":" + n)
                .redirectError(new File(args[1])).start();
        try {
            output = c.inputReader();
            input = new PrintWriter(c.outputWriter(), true);
            Bridge first = null;
            for (int i = n - 1; i > 0; i--) first = new Bridge(i, n, first);
            CentralChannel terminal = new CentralChannel(4);
            first.write(terminal.registration());
            terminal.written();
            int[] headers = {0, 1, 2, 3, 2 + pick};
            String[] packets = new String[5];
            for (int i = 0; i < 5; i++) {
                byte[] fake = new byte[46];
                Arrays.fill(fake, (byte)(11 + i));
                packets[i] = Base64.getEncoder().encodeToString(fake);
            }
            // Two requests before draining, two responses, then one selected response.
            int received = 0;
            int[] cases = new int[2], responses = new int[2];
            for (int end : new int[]{2, 4, 5}) {
                for (int i = received; i < end; i++) {
                    int h = headers[i];
                    byte[] part = terminal.offer(h < 2 ? h : 2, h & 1, packets[i]);
                    assert part != null;
                    while (part != null) {
                        first.write(part);
                        part = terminal.written();
                    }
                }
                if (lose && end == 5) {
                    byte[] lost = radio.removeLast();
                    assert lost[0] == 2 + pick && lost[1] == 3;
                }
                for (byte[] part; (part = first.pull()) != null;) {
                    Frame f = terminal.notification(part);
                    if (f == null) continue;
                    int h = headers[received];
                    assert f.slot == (h & 1) && packets[received].equals(f.packet);
                    assert terminal.receivingPort() == (h < 2 ? 2 : h & 1);
                    if (terminal.receivingPort() == Frame.DESK) cases[f.slot]++;
                    else responses[terminal.receivingPort()]++;
                    received++;
                }
                assert received == (lose && end == 5 ? 4 : end);
                assert cases[0] == 1 && cases[1] == 1;
                if (end == 4) assert responses[0] == 1 && responses[1] == 1;
            }
            assert responses[pick] == (lose ? 1 : 2) && responses[1 - pick] == 1;
            for (Bridge b = first; b != null; b = b.parent) b.relay.stop();
            input.close();
            int status = c.waitFor();
            assert status == 0;
        } finally {
            c.destroy();
        }
    }
}
