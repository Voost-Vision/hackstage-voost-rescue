package ro.voost.blehop;

import android.bluetooth.*;
import android.content.Context;
import android.content.Intent;
import android.os.Looper;
import android.util.Log;

import java.io.*;
import java.util.ArrayList;
import java.util.List;

// Only the central's platform callbacks are simulated here. All writes go
// through the Android lab's Relay and BleRelayProtocol, including its CCCD.
public final class RelayProbe extends BluetoothGattCallback {
    private BluetoothGatt link;
    private BluetoothGattCharacteristic tx, rx;
    private final List<byte[]> notifications = new ArrayList<>();
    private boolean read, subscribed, written;

    @Override public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c,
                                               byte[] value, int status) {
        assert g == link && c == tx && status == 0 && value.length == 1 && (value[0] & 1) == 1;
        read = true;
    }

    @Override public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) {
        assert g == link && status == 0 && read;
        subscribed = true;
    }

    @Override public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
        assert g == link && c == tx && status == 0 && !written;
        written = true;
    }

    @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value) {
        assert g == link && c == rx && subscribed && value.length == 18;
        notifications.add(value);
    }

    private void write(byte[] part) {
        written = false;
        notifications.clear();
        assert link.writeCharacteristic(tx, part, BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT) == 0;
        Looper.advance(20);
        assert written;
    }

    private void connect(Main relay) {
        Context central = new Context();
        central.hardware = new BluetoothDevice("S", 37);
        central.hardware.join(relay.hardware, -61);
        link = relay.hardware.connectGatt(central, false, this, BluetoothDevice.TRANSPORT_LE);
        Looper.advance(20);
        assert link.discoverServices();
        Looper.advance(20);
        BluetoothGattService service = link.getService(Ble.SERVICE);
        tx = service.getCharacteristic(Ble.WRITE);
        rx = service.getCharacteristic(Ble.NOTIFY);
        assert link.readCharacteristic(tx);
        Looper.advance(20);
        assert read && link.setCharacteristicNotification(rx, true);
        assert link.writeDescriptor(rx.getDescriptor(Ble.CCCD), BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE) == 0;
        Looper.advance(20);
        assert subscribed;
        write(new byte[]{(byte)0xf0, 4});
        assert notifications.isEmpty() && Log.lines.contains("releu=legat");
    }

    private void round(String command, int pick, int delivered, boolean cold) throws Exception {
        BluetoothGatt.writes = BluetoothGatt.notifies = 0;
        BluetoothGatt.dropAfter = delivered;
        Process child = new ProcessBuilder(command, "" + pick, "" + delivered, cold ? "100" : "0")
                .redirectError(ProcessBuilder.Redirect.INHERIT).start();
        try (InputStream fromC = child.getInputStream(); OutputStream toC = child.getOutputStream()) {
            while (true) {
                byte[] part = fromC.readNBytes(18);
                if (part.length == 0) break;
                assert part.length == 18;
                write(part);
                toC.write(notifications.size());
                for (byte[] bytes : notifications) toC.write(bytes);
                toC.flush();
            }
            assert child.waitFor() == 0;
            int frames = 2 + Math.min(2, delivered / 4) + (delivered >= 16 ? 1 : 0);
            assert BluetoothGatt.writes == 4 * frames && BluetoothGatt.notifies == 4 * frames;
        } finally {
            child.destroyForcibly();
        }
    }

    public static void main(String[] args) throws Exception {
        for (int pick = 0; pick < 2; pick++) {
            Looper.reset();
            Log.lines.clear();
            BluetoothDevice device = new BluetoothDevice("X", 37);
            Main[] holder = new Main[1];
            device.main.run(() -> {
                holder[0] = new Main();
                holder[0].hardware = device;
                holder[0].onCreate(null);
                holder[0].onNewIntent(new Intent().putExtra("cmd", "relay"));
            });
            Main relay = holder[0];
            Looper.advance(20);
            assert Log.lines.contains("releu=activ");
            RelayProbe probe = new RelayProbe();
            probe.connect(relay);
            probe.round(args[0], pick, 20, true);
            probe.round(args[0], 1 - pick, 20, false);
            assert Log.lines.contains("intrări=5 retururi=5") && Log.lines.contains("intrări=10 retururi=10");
            for (int n = 0; n < 20; n++) probe.round(args[0], pick, n, false);
            probe.link.disconnect();
            Looper.advance(20);
            relay.hardware.main.run(() -> relay.onNewIntent(new Intent().putExtra("cmd", "stop")));
        }
        System.out.println("OK · C ↔ Relay Java · GATT simulat API 37 · 4 runde complete și 40 cu pierderi");
    }
}
