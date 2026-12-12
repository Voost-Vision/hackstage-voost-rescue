"use strict";

// The probe supplies every BLE callback and explicitly drains the worker.
const { join } = require("node:path");
const { writeFileSync } = require("node:fs");

module.exports = dir => {
  const sources = [];
  function source(pkg, type, body) {
    const file = join(dir, type + ".java");
    writeFileSync(file, `package android.${pkg};
      import android.os.*;
      import android.content.*;
      import android.bluetooth.*;
      import android.bluetooth.le.*;
      import java.util.*;
      public class ${type} { ${body} }
    `);
    sources.push(file);
  }

  source("os", "Build", "public static class VERSION { public static int SDK_INT = 25; }");
  source("os", "ParcelUuid", `
    public final UUID value;
    public ParcelUuid(UUID value) { this.value = value; }`);
  source("os", "HandlerThread", `
    public HandlerThread(String name) {}
    public void start() {}
    public HandlerThread getLooper() { return this; }
    public void quit() { Handler.queue.clear(); }`);
  source("os", "Handler", `
    static final TreeMap<Long, List<Runnable>> queue = new TreeMap<>();
    static long now;
    public Handler(HandlerThread thread) {}
    public boolean post(Runnable action) { return postDelayed(action, 0); }
    public boolean postDelayed(Runnable action, long delay) {
      return queue.computeIfAbsent(now + delay, k -> new ArrayList<>()).add(action);
    }
    public void removeCallbacks(Runnable action) {
      for (List<Runnable> tasks : queue.values()) tasks.remove(action);
    }
    public static void advance(long ms) {
      long end = now + ms;
      while (!queue.isEmpty() && queue.firstKey() <= end) {
        now = queue.firstKey();
        queue.pollFirstEntry().getValue().forEach(Runnable::run);
      }
      now = end;
    }`);

  source("content", "Context", `
    public final BluetoothManager manager = new BluetoothManager();
    public Context getApplicationContext() { return this; }
    public <T> T getSystemService(Class<T> type) { return type.cast(manager); }`);

  const le = (name, body) => source("bluetooth.le", name, body);
  le("AdvertiseSettings", `
    public static final int ADVERTISE_MODE_LOW_LATENCY = 2, ADVERTISE_TX_POWER_HIGH = 3;
    public static class Builder {
      public Builder setAdvertiseMode(int mode) { return this; }
      public Builder setTxPowerLevel(int level) { return this; }
      public Builder setConnectable(boolean value) { assert value; return this; }
      public AdvertiseSettings build() { return new AdvertiseSettings(); }
    }`);
  le("AdvertiseData", `
    public final List<UUID> uuids = new ArrayList<>();
    public static class Builder {
      final AdvertiseData data = new AdvertiseData();
      public Builder setIncludeDeviceName(boolean include) { assert !include; return this; }
      public Builder addServiceUuid(ParcelUuid id) { data.uuids.add(id.value); return this; }
      public AdvertiseData build() { return data; }
    }`);
  le("AdvertiseCallback", `
    public static final int ADVERTISE_FAILED_FEATURE_UNSUPPORTED = 5;
    public void onStartSuccess(AdvertiseSettings settings) {}
    public void onStartFailure(int code) {}`);
  le("BluetoothLeAdvertiser", `
    public AdvertiseData main, scan;
    public AdvertiseCallback callback;
    public void startAdvertising(AdvertiseSettings settings, AdvertiseData data, AdvertiseCallback cb) {
      startAdvertising(settings, data, null, cb);
    }
    public void startAdvertising(AdvertiseSettings settings, AdvertiseData data,
                                 AdvertiseData response, AdvertiseCallback cb) {
      assert callback == null;
      main = data;
      scan = response;
      callback = cb;
    }
    public void stopAdvertising(AdvertiseCallback cb) { if (callback == cb) callback = null; }`);

  const bt = (name, body) => source("bluetooth", name, body);
  bt("BluetoothDevice", "");
  bt("BluetoothProfile", "public static final int STATE_CONNECTED = 2, STATE_DISCONNECTED = 0, GATT_SERVER = 8;");
  bt("BluetoothGatt", `
    public static final int GATT_SUCCESS = 0, GATT_REQUEST_NOT_SUPPORTED = 6,
      GATT_READ_NOT_PERMITTED = 2, GATT_INVALID_OFFSET = 7;`);
  bt("BluetoothStatusCodes", "public static final int SUCCESS = 0, ERROR_MISSING_BLUETOOTH_CONNECT_PERMISSION = 6;");
  bt("BluetoothManager", `
    public BluetoothGattServer server;
    private final BluetoothAdapter adapter = new BluetoothAdapter();
    public BluetoothAdapter getAdapter() { return adapter; }
    public List<BluetoothDevice> getConnectedDevices(int profile) {
      if (profile != BluetoothProfile.GATT_SERVER) throw new IllegalArgumentException("Profile");
      return server == null ? new ArrayList<>() : new ArrayList<>(server.clients);
    }
    public BluetoothGattServer openGattServer(Context context, BluetoothGattServerCallback cb) {
      assert server == null || server.closed;
      return server = new BluetoothGattServer(cb);
    }`);
  bt("BluetoothAdapter", `
    private final BluetoothLeAdvertiser advertiser = new BluetoothLeAdvertiser();
    public boolean isEnabled() { return true; }
    public BluetoothLeAdvertiser getBluetoothLeAdvertiser() { return advertiser; }`);
  bt("BluetoothGattService", `
    public static final int SERVICE_TYPE_PRIMARY = 0;
    public BluetoothGattCharacteristic input, output;
    private final UUID uuid;
    public BluetoothGattService(UUID id, int type) { uuid = id; }
    public UUID getUuid() { return uuid; }
    public boolean addCharacteristic(BluetoothGattCharacteristic c) {
      if (c.properties == BluetoothGattCharacteristic.PROPERTY_WRITE) input = c;
      else output = c;
      return true;
    }`);
  bt("BluetoothGattDescriptor", `
    public static final int PERMISSION_READ = 1, PERMISSION_WRITE = 16;
    public static final byte[] ENABLE_NOTIFICATION_VALUE = {1, 0}, DISABLE_NOTIFICATION_VALUE = {0, 0};
    private final UUID uuid;
    public BluetoothGattDescriptor(UUID id, int permissions) { uuid = id; }
    public UUID getUuid() { return uuid; }`);
  bt("BluetoothGattCharacteristic", `
    public static final int PROPERTY_WRITE = 8, PROPERTY_NOTIFY = 16, PERMISSION_WRITE = 16;
    public BluetoothGattDescriptor cccd;
    private final UUID uuid;
    final int properties;
    byte[] value;
    public BluetoothGattCharacteristic(UUID id, int props, int permissions) { uuid = id; properties = props; }
    public UUID getUuid() { return uuid; }
    public boolean addDescriptor(BluetoothGattDescriptor d) { cccd = d; return true; }
    public boolean setValue(byte[] bytes) { value = bytes; return true; }`);
  bt("BluetoothGattServerCallback", `
    public void onServiceAdded(int status, BluetoothGattService service) {}
    public void onConnectionStateChange(BluetoothDevice d, int status, int state) {}
    public void onDescriptorReadRequest(BluetoothDevice d, int id, int offset, BluetoothGattDescriptor desc) {}
    public void onDescriptorWriteRequest(BluetoothDevice d, int id, BluetoothGattDescriptor desc,
                                        boolean prepared, boolean respond, int offset, byte[] bytes) {}
    public void onExecuteWrite(BluetoothDevice d, int id, boolean execute) {}
    public void onCharacteristicReadRequest(BluetoothDevice d, int id, int offset, BluetoothGattCharacteristic c) {}
    public void onCharacteristicWriteRequest(BluetoothDevice d, int id, BluetoothGattCharacteristic c,
                                            boolean prepared, boolean respond, int offset, byte[] bytes) {}
    public void onNotificationSent(BluetoothDevice d, int status) {}`);
  bt("BluetoothGattServer", `
    public final BluetoothGattServerCallback callback;
    public final Set<BluetoothDevice> clients = new LinkedHashSet<>();
    public BluetoothGattService service;
    public boolean closed, responseOk = true, lostRequest;
    public int lastId, lastStatus;
    public BluetoothDevice pending, cancelled;
    public byte[] part;
    public BluetoothGattServer(BluetoothGattServerCallback cb) { callback = cb; }
    public boolean addService(BluetoothGattService s) { service = s; return true; }
    public void cancelConnection(BluetoothDevice d) { cancelled = d; clients.remove(d); }
    public void close() { closed = true; clients.clear(); }
    public boolean sendResponse(BluetoothDevice d, int id, int status, int offset, byte[] value) {
      assert !closed && id > lastId;
      if (lostRequest) throw new NullPointerException("Android 7.1.1 sendResponse");
      lastId = id;
      lastStatus = status;
      return responseOk;
    }
    public boolean notifyCharacteristicChanged(BluetoothDevice d, BluetoothGattCharacteristic c, boolean confirm) {
      assert !closed && pending == null && c == service.output && !confirm && c.value.length == 18;
      pending = d;
      part = c.value.clone();
      return true;
    }
    public int notifyCharacteristicChanged(BluetoothDevice d, BluetoothGattCharacteristic c, boolean confirm, byte[] v) {
      throw new AssertionError("API 33 pe Android 7.1.1");
    }`);
  return sources;
};
