package android.bluetooth;

import android.bluetooth.le.*;
import android.content.Context;
import android.os.ParcelUuid;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

// Simulated CoreBluetooth callbacks. Root selection and wire format run in DeskWire.h.
final class Mac extends BluetoothGattCallback {
    static { System.loadLibrary("wire"); }
    private static native boolean root(byte[] ids);
    private static native void clear();
    private static native byte[] receive(byte[] value);
    private static native int enqueue(int slot, byte[] body);
    private static native boolean complete(int status);
    private static native byte[] fragment();

    private static final UUID SERVICE = UUID.fromString("63c31e00-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID WRITE = UUID.fromString("63c31e01-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID NOTIFY = UUID.fromString("63c31e02-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private final Context context = new Context();
    private BluetoothGatt link;
    private BluetoothGattCharacteristic tx;
    private boolean ready;

    Mac(BluetoothDevice host) { context.hardware = host; }

    void scan() {
        BluetoothDevice host = context.hardware;
        host.scan(new ScanFilter.Builder().setServiceUuid(new ParcelUuid(SERVICE)).build(), new ScanCallback() {
            public void onScanResult(int type, ScanResult result) {
                if (!result.isConnectable()) return;
                java.util.List<ParcelUuid> ids = result.getScanRecord().getServiceUuids();
                ByteBuffer bytes = ByteBuffer.allocate(ids.size() * 16);
                for (ParcelUuid id : ids) {
                    UUID uuid = id.getUuid();
                    bytes.putLong(uuid.getMostSignificantBits()).putLong(uuid.getLeastSignificantBits());
                }
                if (!root(bytes.array())) return;
                host.stopScan(this);
                link = result.getDevice().connectGatt(context, false, Mac.this, BluetoothDevice.TRANSPORT_LE);
            }
        });
    }

    public void onConnectionStateChange(BluetoothGatt gatt, int status, int state) {
        if (link != gatt) return;
        if (state == 2 && status == 0) {
            gatt.discoverServices();
        } else {
            ready = false;
            link = null;
            clear();
            context.hardware.callbacks.postDelayed(this::scan, 1000);
        }
    }

    public void onServicesDiscovered(BluetoothGatt gatt, int status) {
        BluetoothGattService service = gatt.getService(SERVICE);
        tx = service.getCharacteristic(WRITE);
        BluetoothGattCharacteristic rx = service.getCharacteristic(NOTIFY);
        if (status != 0 || !gatt.setCharacteristicNotification(rx, true) ||
                gatt.writeDescriptor(rx.getDescriptor(CCCD), BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE) != 0)
            throw new AssertionError("Mac subscription");
    }

    public void onDescriptorWrite(BluetoothGatt gatt, BluetoothGattDescriptor descriptor, int status) {
        if (status != 0) throw new AssertionError("Mac descriptor");
        write(new byte[]{(byte)0xf0, 2});
    }

    private void write(byte[] value) {
        if (value != null && link.writeCharacteristic(tx, value, BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT) != 0)
            throw new AssertionError("Mac write");
    }

    public void onCharacteristicWrite(BluetoothGatt gatt, BluetoothGattCharacteristic target, int status) {
        if (gatt != link) return;
        if (ready ? !complete(status) : status != 0) {
            gatt.disconnect();
            return;
        }
        if (ready) write(fragment());
        else ready = true;
    }

    public void onCharacteristicChanged(BluetoothGatt gatt, BluetoothGattCharacteristic source, byte[] value) {
        if (gatt != link || !ready) return;
        byte[] frame = receive(value);
        if (frame != null) context.hardware.log("packet 2 " + frame[0] + " " +
                new String(frame, 1, frame.length - 1, StandardCharsets.US_ASCII));
    }

    void reply(int slot, String packet) {
        if (!ready) throw new AssertionError("Mac offline");
        int count = enqueue(slot, packet.getBytes(StandardCharsets.US_ASCII));
        if (count == 0) throw new AssertionError("Mac queue");
        if (count == 1) write(fragment());
    }
}
