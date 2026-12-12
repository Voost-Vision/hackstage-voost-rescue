package android.bluetooth;

import android.bluetooth.le.*;
import android.content.Context;
import android.os.*;
import java.util.*;

public final class BluetoothDevice {
    public static final int TRANSPORT_LE = 2, PHY_LE_1M_MASK = 1;
    public final String name;
    public final Looper main;
    final Handler callbacks;
    final Map<BluetoothDevice, Integer> neighbors = new LinkedHashMap<>();
    private ScanCallback scanner;
    private ScanFilter filter;
    private AdvertiseCallback advertising;
    private AdvertiseData data, response;
    private boolean connectable;
    BluetoothGattServer server;
    public boolean hideResponse;

    public BluetoothDevice(String name, int sdk) {
        this.name = name;
        main = new Looper(sdk);
        callbacks = new Handler(main);
    }
    public void log(String message) { System.out.println(name + " " + message); }
    public void join(BluetoothDevice other, int dbm) {
        neighbors.put(other, dbm);
        other.neighbors.put(this, dbm);
    }

    public void scan(ScanFilter request, ScanCallback callback) {
        if (scanner != null) throw new AssertionError("Overlapping scans");
        filter = request;
        scanner = callback;
        log("scan");
        for (BluetoothDevice peer : neighbors.keySet()) observe(peer);
    }

    public void stopScan(ScanCallback callback) {
        if (scanner == callback) scanner = null;
    }

    // Only actual changes (scan begins, advertisement begins, scan response
    // becomes available) generate reports. Android supplies decoded UUIDs.
    public void observe(BluetoothDevice peer) {
        if (scanner == null || peer.data == null) return;
        List<ParcelUuid> ids = new ArrayList<>(peer.data.ids);
        if (!hideResponse && peer.response != null) ids.addAll(peer.response.ids);
        if (ids.stream().noneMatch(id -> id.getUuid().equals(filter.id.getUuid()))) {
            log("filtered " + peer.name);
            return;
        }
        ScanResult result = new ScanResult(peer, new ScanRecord(ids), neighbors.get(peer), peer.connectable);
        ScanCallback target = scanner;
        callbacks.postDelayed(() -> {
            if (scanner != target) return;
            log("saw " + peer.name + " " + ids.size());
            target.onScanResult(1, result);
        }, 5);
    }

    public void advertise(AdvertiseSettings settings, AdvertiseData ad, AdvertiseData scan,
                          AdvertiseCallback callback) {
        if (advertising != null) throw new AssertionError("Duplicate advertisement");
        advertising = callback;
        data = ad;
        response = scan;
        connectable = settings.connectable;
        if (!name.equals("X")) {
            if (!connectable || ad.ids.size() != 1 || scan == null || scan.ids.size() != 1)
                throw new AssertionError("Expected service and scan response");
            log("ad " + ad.ids.get(0).getUuid() + " " + scan.ids.get(0).getUuid());
        }
        callbacks.post(() -> callback.onStartSuccess(settings));
        for (BluetoothDevice peer : neighbors.keySet()) peer.observe(this);
    }

    public void stopAdvertising(AdvertiseCallback callback) {
        if (advertising != callback) return;
        log("withdraw");
        data = response = null;
        advertising = null;
    }

    public BluetoothGatt connectGatt(Context context, boolean auto, BluetoothGattCallback callback, int transport) {
        return connectGatt(context, auto, callback, transport, 1, context.hardware.callbacks);
    }
    public BluetoothGatt connectGatt(Context context, boolean auto, BluetoothGattCallback callback,
                                     int transport, int phy, Handler handler) {
        BluetoothDevice client = context.hardware;
        if (!neighbors.containsKey(client) || server == null || !connectable || data == null)
            throw new AssertionError(client.name + " cannot reach " + name);
        client.log("connect " + name);
        return new BluetoothGatt(client, server, callback, handler);
    }
}
