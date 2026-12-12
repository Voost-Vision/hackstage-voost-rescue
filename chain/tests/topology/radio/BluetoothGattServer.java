package android.bluetooth;

import java.util.*;

public final class BluetoothGattServer {
    final BluetoothDevice host;
    final BluetoothGattServerCallback callback;
    final Map<BluetoothDevice, BluetoothGatt> clients = new LinkedHashMap<>();
    BluetoothGattService service;

    BluetoothGattServer(BluetoothDevice host, BluetoothGattServerCallback callback) {
        this.host = host;
        this.callback = callback;
        if (host.server != null) throw new AssertionError("Duplicate GATT server");
        host.server = this;
    }
    public boolean addService(BluetoothGattService value) {
        service = value;
        return host.callbacks.postDelayed(() -> callback.onServiceAdded(0, value), 1);
    }
    public boolean sendResponse(BluetoothDevice client, int id, int status, int offset, byte[] data) {
        return clients.get(client).respond(id, status);
    }
    public boolean notifyCharacteristicChanged(BluetoothDevice client, BluetoothGattCharacteristic source,
                                               boolean confirm) {
        return notifyCharacteristicChanged(client, source, confirm, source.getValue()) == 0;
    }
    public int notifyCharacteristicChanged(BluetoothDevice client, BluetoothGattCharacteristic source,
                                           boolean confirm, byte[] value) {
        clients.get(client).notification(source, value);
        return 0;
    }
    public void cancelConnection(BluetoothDevice client) {
        BluetoothGatt link = clients.get(client);
        if (link != null) link.disconnect();
    }
    public void close() {
        for (BluetoothGatt link : new ArrayList<>(clients.values())) link.disconnect();
        host.server = null;
    }
}
