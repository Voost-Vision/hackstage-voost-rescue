"use strict";

// Minimal JVM doubles for the Android methods used by Central. The test drives
// individual radio callbacks, including callbacks arriving after stopScan().
const { join } = require("node:path");
const { writeFileSync } = require("node:fs");

module.exports = dir => {
  const sources = [];
  function source(pkg, name, body) {
    const file = join(dir, name + ".java");
    writeFileSync(file, `package android${pkg ? "." + pkg : ""};
      import android.os.*;
      import android.content.*;
      import android.content.pm.*;
      import android.bluetooth.*;
      import android.bluetooth.le.*;
      import java.util.*;
      public class ${name} { ${body} }`);
    sources.push(file);
  }

  source("", "Manifest", `public static class permission {
    public static final String BLUETOOTH_SCAN = "scan", BLUETOOTH_CONNECT = "connect", ACCESS_FINE_LOCATION = "fine";
  }`);
  source("content.pm", "PackageManager", `
    public static final String FEATURE_BLUETOOTH_LE = "le";
    public static final int PERMISSION_GRANTED = 0;
    public boolean hasSystemFeature(String feature) { return true; }`);
  source("content", "Context", `
    public final BluetoothManager manager = new BluetoothManager();
    public Context getApplicationContext() { return this; }
    public int checkSelfPermission(String permission) { return 0; }
    public PackageManager getPackageManager() { return new PackageManager(); }
    public <T> T getSystemService(Class<T> type) { return type.cast(manager); }`);
  source("os", "Build", "public static class VERSION { public static int SDK_INT = 33; }");
  source("os", "ParcelUuid", `
    private final UUID value;
    public ParcelUuid(UUID value) { this.value = value; }
    public UUID getUuid() { return value; }`);
  source("os", "SystemClock", `
    static long now;
    public static long uptimeMillis() { return now; }
    public static long elapsedRealtime() { return now; }
    public static void advance(long ms) {
      long end = now + ms;
      while (!Handler.queue.isEmpty() && Handler.queue.firstKey() <= end) {
        now = Handler.queue.firstKey();
        Handler.queue.pollFirstEntry().getValue().forEach(Runnable::run);
      }
      now = end;
    }`);
  source("os", "HandlerThread", `
    public HandlerThread(String name) {}
    public void start() {}
    public HandlerThread getLooper() { return this; }
    public static boolean current = true;
    public boolean isCurrentThread() { return current; }
    public void quit() { Handler.queue.clear(); }`);
  source("os", "Handler", `
    static final TreeMap<Long,List<Runnable>> queue = new TreeMap<>();
    final HandlerThread thread;
    public Handler(HandlerThread thread) { this.thread = thread; }
    public HandlerThread getLooper() { return thread; }
    public void post(Runnable action) {
      if (thread.isCurrentThread()) action.run();
      else postDelayed(action, 0);
    }
    public void postAtFrontOfQueue(Runnable action) { action.run(); }
    public void postDelayed(Runnable action, long ms) { postAtTime(action, SystemClock.uptimeMillis() + ms); }
    public void postAtTime(Runnable action, long time) {
      queue.computeIfAbsent(time, t -> new ArrayList<>()).add(action);
    }
    public void removeCallbacks(Runnable action) {
      for (List<Runnable> items : queue.values()) items.removeIf(i -> i == action);
    }`);

  const le = (name, body) => source("bluetooth.le", name, body);
  le("ScanFilter", `public static class Builder {
    public Builder setServiceUuid(ParcelUuid uuid) { return this; }
    public ScanFilter build() { return new ScanFilter(); }
  }`);
  le("ScanSettings", `public static final int SCAN_MODE_LOW_LATENCY = 2;
    public static class Builder {
      public Builder setScanMode(int mode) { return this; }
      public ScanSettings build() { return new ScanSettings(); }
    }`);
  le("ScanCallback", `
    public static final int SCAN_FAILED_FEATURE_UNSUPPORTED = 4, SCAN_FAILED_SCANNING_TOO_FREQUENTLY = 6;
    public void onScanResult(int type, ScanResult result) {}
    public void onScanFailed(int code) {}`);
  le("ScanRecord", `
    private final List<ParcelUuid> ids;
    public ScanRecord(List<ParcelUuid> ids) { this.ids = ids; }
    public List<ParcelUuid> getServiceUuids() { return ids; }`);
  le("ScanResult", `
    private final BluetoothDevice device;
    private final ScanRecord record;
    private final int rssi;
    public ScanResult(BluetoothDevice device) { this(device, null, -65); }
    public ScanResult(BluetoothDevice device, ScanRecord record, int rssi) {
      this.device = device;
      this.record = record;
      this.rssi = rssi;
    }
    public ScanRecord getScanRecord() { return record; }
    public int getRssi() { return rssi; }
    public boolean isConnectable() { return device != null; }
    public BluetoothDevice getDevice() { return device; }`);
  le("BluetoothLeScanner", `
    public ScanCallback active;
    public final List<Long> starts = new ArrayList<>();
    public void startScan(List<ScanFilter> filters, ScanSettings settings, ScanCallback callback) {
      assert active == null && filters.size() == 1;
      active = callback;
      starts.add(SystemClock.uptimeMillis());
    }
    public void stopScan(ScanCallback callback) { assert active == callback; active = null; }`);

  const bt = (name, body) => source("bluetooth", name, body);
  bt("BluetoothManager", `
    private final BluetoothAdapter adapter = new BluetoothAdapter();
    public BluetoothAdapter getAdapter() { return adapter; }`);
  bt("BluetoothAdapter", `
    private final BluetoothLeScanner scanner = new BluetoothLeScanner();
    public boolean enabled = true;
    public boolean isEnabled() { return enabled; }
    public BluetoothLeScanner getBluetoothLeScanner() { return scanner; }`);
  bt("BluetoothProfile", "public static final int STATE_CONNECTED = 2;");
  bt("BluetoothStatusCodes", "public static final int SUCCESS = 0, ERROR_MISSING_BLUETOOTH_CONNECT_PERMISSION = 6;");
  bt("BluetoothDevice", `
    public static final int TRANSPORT_LE = 2, PHY_LE_1M_MASK = 1;
    public BluetoothGatt link;
    public BluetoothGatt connectGatt(Context c, boolean auto, BluetoothGattCallback callback, int transport) {
      assert Build.VERSION.SDK_INT < 26 && !auto && transport == TRANSPORT_LE;
      return link = new BluetoothGatt();
    }
    public BluetoothGatt connectGatt(Context c, boolean auto, BluetoothGattCallback callback, int transport,
                                     int phy, Handler worker) {
      assert !auto && transport == TRANSPORT_LE;
      return link = new BluetoothGatt();
    }`);
  bt("BluetoothGattCallback", `
    public void onConnectionStateChange(BluetoothGatt g, int status, int state) {}
    public void onServiceChanged(BluetoothGatt g) {}
    public void onServicesDiscovered(BluetoothGatt g, int status) {}
    public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) {}
    public void onReadRemoteRssi(BluetoothGatt g, int rssi, int status) {}
    public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {}
    public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {}
    public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value) {}`);
  bt("BluetoothGattDescriptor", `
    public static final byte[] ENABLE_NOTIFICATION_VALUE = {1,0};
    public boolean setValue(byte[] bytes) { return true; }`);
  bt("BluetoothGattCharacteristic", `
    public static final int PROPERTY_WRITE = 8, PROPERTY_NOTIFY = 16, WRITE_TYPE_DEFAULT = 2;
    public final BluetoothGattDescriptor cccd = new BluetoothGattDescriptor();
    public int getProperties() { return PROPERTY_WRITE | PROPERTY_NOTIFY; }
    public BluetoothGattDescriptor getDescriptor(UUID id) { return cccd; }
    public void setWriteType(int type) {}
    private byte[] value;
    public boolean setValue(byte[] bytes) { value = bytes; return true; }
    public byte[] getValue() { return value; }`);
  bt("BluetoothGattService", `
    public final BluetoothGattCharacteristic tx = new BluetoothGattCharacteristic(), rx = new BluetoothGattCharacteristic();
    public BluetoothGattCharacteristic getCharacteristic(UUID id) {
      return id.toString().startsWith("63c31e01") ? tx : rx;
    }`);
  bt("BluetoothGatt", `
    public static final int GATT_SUCCESS = 0;
    public final BluetoothGattService service = new BluetoothGattService();
    public boolean closed;
    public byte[] pending;
    public int reads;
    public boolean allowRead = true;
    public RuntimeException readFailure;
    public boolean readRemoteRssi() {
      assert !closed && pending == null;
      reads++;
      if (readFailure != null) throw readFailure;
      return allowRead;
    }
    public boolean discoverServices() { return true; }
    public BluetoothGattService getService(UUID id) { return service; }
    public boolean setCharacteristicNotification(BluetoothGattCharacteristic c, boolean enabled) { return true; }
    public int writeDescriptor(BluetoothGattDescriptor d, byte[] bytes) { return 0; }
    public boolean writeDescriptor(BluetoothGattDescriptor d) { return true; }
    public int writeCharacteristic(BluetoothGattCharacteristic c, byte[] bytes, int type) {
      assert !closed && pending == null && c == service.tx;
      pending = bytes;
      return 0;
    }
    public boolean writeCharacteristic(BluetoothGattCharacteristic c) {
      return writeCharacteristic(c, c.getValue(), 2) == 0;
    }
    public void disconnect() {}
    public void close() { closed = true; }`);
  return sources;
};
