package android.bluetooth;

import android.os.*;
import java.util.UUID;
import java.util.function.IntConsumer;

public final class BluetoothGatt {
    public static final int GATT_SUCCESS = 0, GATT_READ_NOT_PERMITTED = 2,
        GATT_REQUEST_NOT_SUPPORTED = 6, GATT_INVALID_OFFSET = 7;

    private final BluetoothDevice client;
    private final BluetoothGattServer server;
    private final BluetoothGattCallback callback;
    private final Handler worker;
    private BluetoothGattService service;
    private BluetoothGattCharacteristic rx;
    private boolean connected = true;
    private int request;
    private IntConsumer pending;

    BluetoothGatt(BluetoothDevice client, BluetoothGattServer server,
                  BluetoothGattCallback callback, Handler worker) {
        this.client = client;
        this.server = server;
        this.callback = callback;
        this.worker = worker;
        if (server.clients.put(client, this) != null) throw new AssertionError("Duplicate connection");
        server.host.callbacks.postDelayed(() -> server.callback.onConnectionStateChange(client, 0, 2), 1);
        worker.postDelayed(() -> callback.onConnectionStateChange(this, 0, 2), 1);
    }

    public boolean discoverServices() {
        service = server.service.copy();
        worker.postDelayed(() -> callback.onServicesDiscovered(this, 0), 1);
        return true;
    }
    public BluetoothGattService getService(UUID id) { return id.equals(service.getUuid()) ? service : null; }
    public boolean setCharacteristicNotification(BluetoothGattCharacteristic target, boolean enable) {
        rx = enable ? target : null;
        return true;
    }
    public boolean readRemoteRssi() {
        worker.postDelayed(() -> callback.onReadRemoteRssi(this, client.neighbors.get(server.host), 0), 1);
        return true;
    }

    private int begin(IntConsumer complete) {
        if (!connected || pending != null) throw new AssertionError("Unexpected write");
        pending = complete;
        return ++request;
    }
    boolean respond(int id, int status) {
        if (request != id || pending == null) throw new AssertionError("Unexpected response");
        IntConsumer complete = pending;
        pending = null;
        worker.postDelayed(() -> complete.accept(status), 1);
        return true;
    }

    public boolean writeDescriptor(BluetoothGattDescriptor descriptor) {
        return writeDescriptor(descriptor, descriptor.value) == 0;
    }
    public int writeDescriptor(BluetoothGattDescriptor descriptor, byte[] value) {
        int id = begin(status -> callback.onDescriptorWrite(this, descriptor, status));
        BluetoothGattDescriptor remote = server.service.getCharacteristic(rx.getUuid()).getDescriptor(descriptor.getUuid());
        byte[] bytes = value.clone();
        server.host.callbacks.postDelayed(() -> server.callback.onDescriptorWriteRequest(
            client, id, remote, false, true, 0, bytes), 1);
        return 0;
    }
    public boolean writeCharacteristic(BluetoothGattCharacteristic tx) {
        return writeCharacteristic(tx, tx.getValue(), tx.type) == 0;
    }
    public int writeCharacteristic(BluetoothGattCharacteristic tx, byte[] value, int type) {
        if (type != BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT) throw new AssertionError("Write type");
        byte[] bytes = value.clone();
        int id = begin(status -> {
            if (status != 0) throw new AssertionError("Rejected write " + client.name + " → " + server.host.name);
            if ((bytes[0] & 255) == 240) {
                StringBuilder registration = new StringBuilder();
                for (byte b : bytes) registration.append(String.format("%02x", b & 255));
                client.log("registered " + server.host.name + " " + registration);
            }
            callback.onCharacteristicWrite(this, tx, status);
        });
        BluetoothGattCharacteristic remote = server.service.getCharacteristic(tx.getUuid());
        server.host.callbacks.postDelayed(() -> server.callback.onCharacteristicWriteRequest(
            client, id, remote, false, true, 0, bytes), 1);
        return 0;
    }

    void notification(BluetoothGattCharacteristic source, byte[] value) {
        if (rx == null || !rx.getUuid().equals(source.getUuid())) throw new AssertionError("Missing CCCD");
        byte[] bytes = value.clone();
        worker.postDelayed(() -> {
            if (Build.VERSION.SDK_INT >= 33) callback.onCharacteristicChanged(this, rx, bytes);
            else {
                rx.setValue(bytes);
                callback.onCharacteristicChanged(this, rx);
            }
        }, 1);
        server.host.callbacks.postDelayed(() -> server.callback.onNotificationSent(client, 0), 2);
    }

    public void disconnect() {
        if (!connected) return;
        connected = false;
        server.clients.remove(client);
        client.log("lost " + server.host.name);
        server.host.callbacks.post(() -> server.callback.onConnectionStateChange(client, 0, 0));
        worker.post(() -> callback.onConnectionStateChange(this, 0, 0));
    }
    public void close() { disconnect(); }
}
