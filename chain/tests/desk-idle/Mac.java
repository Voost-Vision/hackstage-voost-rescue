package android.bluetooth;

import android.bluetooth.le.*;
import android.content.Context;
import android.os.Looper;
import android.os.ParcelUuid;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

// One virtual CoreBluetooth client. The clock, link and callbacks run in Java.
// The C channel handles the desk's packets, write queue and port checks.
final class Mac extends BluetoothGattCallback {
    static { System.loadLibrary("wire"); }
    private static native boolean root(byte[] ids);
    private static native byte[] receive(byte[] value);
    private static native void start(long now);
    private static native long ticket();
    private static native int delay();
    private static native boolean expired(long now);
    private static native byte[] output();
    private static native boolean written(int status, long now);
    private static native boolean submit(int slot, byte[] body, long now);

    private static UUID uuid(int n) {
        return UUID.fromString("63c31e0" + n + "-0b15-4f20-99e9-2b473c4e6300");
    }
    private final Context context = new Context();
    private final BluetoothDevice desk;
    private BluetoothGatt link;
    private BluetoothGattCharacteristic tx;
    private boolean online, silent;
    private String fault = "";

    Mac(BluetoothDevice host) {
        context.hardware = desk = host;
    }

    void scan() {
        desk.scan(new ScanFilter.Builder().setServiceUuid(new ParcelUuid(uuid(0))).build(), new ScanCallback() {
            public void onScanResult(int type, ScanResult result) {
                if (!result.isConnectable()) return;
                List<ParcelUuid> ids = result.getScanRecord().getServiceUuids();
                ByteBuffer data = ByteBuffer.allocate(ids.size() * 16);
                for (ParcelUuid id : ids) {
                    UUID u = id.getUuid();
                    data.putLong(u.getMostSignificantBits()).putLong(u.getLeastSignificantBits());
                }
                if (!root(data.array())) return;
                desk.stopScan(this);
                link = result.getDevice().connectGatt(context, false, Mac.this, BluetoothDevice.TRANSPORT_LE);
            }
        });
    }

    public void onConnectionStateChange(BluetoothGatt gatt, int status, int state) {
        if (gatt != link) return;
        if (status == 0 && state == BluetoothProfile.STATE_CONNECTED) gatt.discoverServices();
        else {
            link = null;
            online = silent = false;
            desk.callbacks.postDelayed(this::scan, 1000);
        }
    }

    public void onServicesDiscovered(BluetoothGatt gatt, int status) {
        BluetoothGattService service = gatt.getService(uuid(0));
        tx = service.getCharacteristic(uuid(1));
        BluetoothGattCharacteristic rx = service.getCharacteristic(uuid(2));
        UUID cccd = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
        if (status != 0 || !gatt.setCharacteristicNotification(rx, true) ||
                gatt.writeDescriptor(rx.getDescriptor(cccd), BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE) != 0)
            throw new AssertionError("Abonare D");
    }

    public void onDescriptorWrite(BluetoothGatt gatt, BluetoothGattDescriptor descriptor, int status) {
        if (status != 0) throw new AssertionError("CCCD D");
        start(Looper.now);
        pump();
    }

    void fault(String kind) {
        if (!online || !fault.isEmpty() || output() != null) throw new AssertionError("Stația ocupată");
        fault = kind;
    }

    private void pump() {
        byte[] value = output();
        if (value == null && Boolean.getBoolean("control.noProbes")) return;
        long current = ticket();
        BluetoothGatt session = link;
        desk.callbacks.postDelayed(() -> {
            if (session != link || current != ticket()) return;
            if (expired(Looper.now)) {
                desk.log("timeout");
                link.disconnect();
            } else {
                desk.log("probe");
                silent = fault.equals("silent");
                pump();
            }
        }, delay());
        if (value == null) return;
        if (silent) {
            desk.log("silent");
            fault = "";
            return; // Local indicators stay active, all contact is lost.
        }
        if (link.writeCharacteristic(tx, value, BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT) != 0)
            throw new AssertionError("Scriere D");
    }

    public void onCharacteristicWrite(BluetoothGatt gatt, BluetoothGattCharacteristic target, int status) {
        if (gatt != link) return;
        if (fault.equals("slow")) {
            fault = "";
            desk.callbacks.postDelayed(() -> onCharacteristicWrite(gatt, target, status), 500);
            return;
        }
        if (!written(status, Looper.now)) {
            link.disconnect();
            return;
        }
        online = true;
        if (output() == null) desk.log("idle");
        pump();
    }

    public void onCharacteristicChanged(BluetoothGatt gatt, BluetoothGattCharacteristic source, byte[] value) {
        if (gatt != link || !online || silent) return;
        byte[] packet = receive(value);
        if (packet != null) desk.log("packet 2 " + packet[0] + " " +
                new String(packet, 1, packet.length - 1, StandardCharsets.US_ASCII));
    }

    void reply(int slot, String packet) {
        if (!online) throw new AssertionError("Stația a pierdut legătura");
        if (submit(slot, packet.getBytes(StandardCharsets.US_ASCII), Looper.now)) pump();
        else desk.log("queued " + slot);
    }
}
