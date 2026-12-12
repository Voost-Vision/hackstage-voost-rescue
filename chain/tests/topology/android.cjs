"use strict";

// Minimal SDK surface for javac. The clock, scanners' shared medium,
// connections, requests and replies live in radio/*.java.
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");

module.exports = function android(dir) {
  function source(name, body, kind = "class") {
    const split = name.lastIndexOf(".");
    const type = name.slice(split + 1);
    const file = join(dir, type + ".java");
    writeFileSync(file, `package android.${name.slice(0, split)};
import android.app.*;
import android.content.*;
import android.bluetooth.*;
import android.bluetooth.le.*;
import android.os.*;
import java.util.*;

public ${kind} ${type} ${body}
`);
  }

  source("os.Build", `{ public static class VERSION { public static int SDK_INT; } }`);
  source("os.IBinder", "{}", "interface");
  source("os.SystemClock", `{
    public static long uptimeMillis() { return Looper.now; }
    public static long elapsedRealtime() { return Looper.now; }
  }`);
  source("os.HandlerThread", `{
    final Looper worker = new Looper();
    public HandlerThread(String name) {}
    public void start() {}
    public Looper getLooper() { return worker; }
    public void quit() { worker.quit(); }
  }`);
  source("os.ParcelUuid", `{
    private final UUID id;
    public ParcelUuid(UUID id) { this.id = id; }
    public UUID getUuid() { return id; }
  }`);
  source("os.PowerManager", `{
    public static final int PARTIAL_WAKE_LOCK = 1;
    public WakeLock newWakeLock(int type, String name) { return new WakeLock(); }
    public static class WakeLock {
      long until;
      public void setReferenceCounted(boolean enabled) {}
      public void acquire(long duration) { until = Looper.now + duration; }
      public boolean isHeld() { return Looper.now < until; }
      public void release() { until = 0; }
    }
  }`);
  source("content.pm.PackageManager", `{
    public static final int PERMISSION_GRANTED = 0;
    public static final String FEATURE_BLUETOOTH_LE = "le";
    public boolean hasSystemFeature(String feature) { return FEATURE_BLUETOOTH_LE.equals(feature); }
  }`);
  source("content.SharedPreferences", `{
    private final Map<String,Object> values = new HashMap<>();
    public SharedPreferences edit() { return this; }
    public void apply() {}
    ${["String", "int", "boolean"].map(t => {
      const suffix = t[0].toUpperCase() + t.slice(1);
      return `public SharedPreferences put${suffix}(String k, ${t} v) { values.put(k, v); return this; }
              public ${t} get${suffix}(String k, ${t} v) { return (${t})values.getOrDefault(k, v); }`;
    }).join("\n")}
  }`);
  source("content.Intent", `{
    public static final int FLAG_ACTIVITY_SINGLE_TOP = 1;
    private String action;
    public Intent(Context context, Class<?> type) {}
    public Intent setAction(String value) { action = value; return this; }
    public String getAction() { return action; }
    public Intent addFlags(int flags) { return this; }
  }`);
  source("app.Service", `extends Context {
    public static final int START_STICKY = 1, START_NOT_STICKY = 2;
    public void startForeground(int id, Notification notice) {}
    public int onStartCommand(Intent intent, int flags, int id) { throw new AssertionError(); }
    public void onDestroy() {}
    public IBinder onBind(Intent intent) { return null; }
  }`);
  source("app.Notification", `{
    public static class Builder {
      public Builder(Context context, String... channel) {}
      public Builder setSmallIcon(int icon) { return this; }
      public Builder setContentTitle(String title) { return this; }
      public Builder setContentText(String text) { return this; }
      public Builder setContentIntent(PendingIntent intent) { return this; }
      public Builder addAction(int icon, String name, PendingIntent action) { return this; }
      public Builder setOnlyAlertOnce(boolean v) { return this; }
      public Builder setOngoing(boolean v) { return this; }
      public Notification build() { return new Notification(); }
    }
  }`);
  source("app.NotificationChannel", "{ public NotificationChannel(String id, String label, int mode) {} }");
  source("app.NotificationManager", `{
    public static final int IMPORTANCE_LOW = 2;
    public void createNotificationChannel(NotificationChannel channel) {}
  }`);
  source("app.PendingIntent", `{
    public static final int FLAG_IMMUTABLE = 1, FLAG_UPDATE_CURRENT = 2;
    public static PendingIntent getActivity(Context c, int i, Intent intent, int flags) { return null; }
    public static PendingIntent getService(Context c, int i, Intent intent, int flags) { return null; }
  }`);
  writeFileSync(join(dir, "Manifest.java"), `package android;
    public class Manifest { public static class permission {
      public static final String ACCESS_FINE_LOCATION = "location", BLUETOOTH_SCAN = "scan",
                                 BLUETOOTH_CONNECT = "connect";
    }}`);
  writeFileSync(join(dir, "R.java"), `package android;
    public class R { public static class drawable {
      public static final int stat_notify_sync = 1, ic_menu_close_clear_cancel = 2;
    }}`);

  const ble = (name, body) => source("bluetooth." + name, body);
  ble("BluetoothProfile", "{ public static final int STATE_CONNECTED = 2, STATE_DISCONNECTED = 0, GATT_SERVER = 8; }");
  ble("BluetoothStatusCodes", "{ public static final int SUCCESS = 0, ERROR_MISSING_BLUETOOTH_CONNECT_PERMISSION = 6; }");
  ble("BluetoothManager", `{
    private final BluetoothDevice host;
    public BluetoothManager(BluetoothDevice host) { this.host = host; }
    public BluetoothAdapter getAdapter() { return new BluetoothAdapter(host); }
    public List<BluetoothDevice> getConnectedDevices(int profile) {
      if (profile != BluetoothProfile.GATT_SERVER) throw new IllegalArgumentException("Profile");
      return host.server == null ? new ArrayList<>() : new ArrayList<>(host.server.clients.keySet());
    }
    public BluetoothGattServer openGattServer(Context c, BluetoothGattServerCallback cb) {
      return new BluetoothGattServer(host, cb);
    }
  }`);
  ble("BluetoothAdapter", `{
    private final BluetoothDevice host;
    BluetoothAdapter(BluetoothDevice host) { this.host = host; }
    public boolean isEnabled() { return true; }
    public BluetoothLeAdvertiser getBluetoothLeAdvertiser() { return new BluetoothLeAdvertiser(host); }
    public BluetoothLeScanner getBluetoothLeScanner() { return new BluetoothLeScanner(host); }
  }`);
  ble("le.BluetoothLeScanner", `{
    private final BluetoothDevice host;
    public BluetoothLeScanner(BluetoothDevice host) { this.host = host; }
    public void startScan(List<ScanFilter> filters, ScanSettings settings, ScanCallback callback) {
      if (filters.size() != 1) throw new AssertionError("Expected one service filter");
      host.scan(filters.get(0), callback);
    }
    public void stopScan(ScanCallback callback) { host.stopScan(callback); }
  }`);
  ble("le.ScanFilter", `{
    public ParcelUuid id;
    public static class Builder {
      private final ScanFilter filter = new ScanFilter();
      public Builder setServiceUuid(ParcelUuid uuid) { filter.id = uuid; return this; }
      public ScanFilter build() { return filter; }
    }
  }`);
  ble("le.ScanSettings", `{
    public static final int SCAN_MODE_LOW_LATENCY = 2;
    public static class Builder {
      public Builder setScanMode(int mode) { return this; }
      public ScanSettings build() { return new ScanSettings(); }
    }
  }`);
  ble("le.ScanCallback", `{
    public static final int SCAN_FAILED_FEATURE_UNSUPPORTED = 4, SCAN_FAILED_SCANNING_TOO_FREQUENTLY = 6;
    public void onScanResult(int type, ScanResult result) {}
    public void onScanFailed(int code) {}
  }`);
  ble("le.ScanRecord", `{
    private final List<ParcelUuid> ids;
    public ScanRecord(List<ParcelUuid> ids) { this.ids = ids; }
    public List<ParcelUuid> getServiceUuids() { return ids; }
  }`);
  ble("le.ScanResult", `{
    private final BluetoothDevice device;
    private final ScanRecord record;
    private final int dbm;
    private final boolean connectable;
    public ScanResult(BluetoothDevice device, ScanRecord record, int dbm, boolean connectable) {
      this.device = device; this.record = record; this.dbm = dbm; this.connectable = connectable;
    }
    public BluetoothDevice getDevice() { return device; }
    public ScanRecord getScanRecord() { return record; }
    public boolean isConnectable() { return connectable; }
    public int getRssi() { return dbm; }
  }`);
  ble("le.BluetoothLeAdvertiser", `{
    private final BluetoothDevice host;
    public BluetoothLeAdvertiser(BluetoothDevice host) { this.host = host; }
    public void startAdvertising(AdvertiseSettings settings, AdvertiseData data, AdvertiseCallback cb) {
      host.advertise(settings, data, null, cb);
    }
    public void startAdvertising(AdvertiseSettings settings, AdvertiseData data, AdvertiseData scan, AdvertiseCallback cb) {
      host.advertise(settings, data, scan, cb);
    }
    public void stopAdvertising(AdvertiseCallback cb) { host.stopAdvertising(cb); }
  }`);
  ble("le.AdvertiseSettings", `{
    public static final int ADVERTISE_MODE_LOW_LATENCY = 2, ADVERTISE_TX_POWER_HIGH = 3;
    public boolean connectable;
    public static class Builder {
      private final AdvertiseSettings settings = new AdvertiseSettings();
      public Builder setAdvertiseMode(int mode) { return this; }
      public Builder setTxPowerLevel(int level) { return this; }
      public Builder setConnectable(boolean value) { settings.connectable = value; return this; }
      public AdvertiseSettings build() { return settings; }
    }
  }`);
  ble("le.AdvertiseCallback", `{
    public static final int ADVERTISE_FAILED_FEATURE_UNSUPPORTED = 5;
    public void onStartSuccess(AdvertiseSettings settings) {}
    public void onStartFailure(int code) {}
  }`);
  ble("le.AdvertiseData", `{
    public final List<ParcelUuid> ids = new ArrayList<>();
    public static class Builder {
      private final AdvertiseData data = new AdvertiseData();
      public Builder setIncludeDeviceName(boolean value) { return this; }
      public Builder addServiceUuid(ParcelUuid id) { data.ids.add(id); return this; }
      public AdvertiseData build() { return data; }
    }
  }`);
  ble("BluetoothGattCallback", `{
    public void onConnectionStateChange(BluetoothGatt g, int status, int state) {}
    public void onServicesDiscovered(BluetoothGatt g, int status) {}
    public void onServiceChanged(BluetoothGatt g) {}
    public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) {}
    public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {}
    public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {}
    public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value) {}
    public void onReadRemoteRssi(BluetoothGatt g, int dbm, int status) {}
  }`);
  ble("BluetoothGattServerCallback", `{
    public void onServiceAdded(int status, BluetoothGattService service) {}
    public void onConnectionStateChange(BluetoothDevice d, int status, int state) {}
    public void onDescriptorReadRequest(BluetoothDevice d, int id, int offset, BluetoothGattDescriptor desc) {}
    public void onDescriptorWriteRequest(BluetoothDevice d, int id, BluetoothGattDescriptor desc,
        boolean prepared, boolean response, int offset, byte[] value) {}
    public void onCharacteristicReadRequest(BluetoothDevice d, int id, int offset, BluetoothGattCharacteristic c) {}
    public void onCharacteristicWriteRequest(BluetoothDevice d, int id, BluetoothGattCharacteristic c,
        boolean prepared, boolean response, int offset, byte[] value) {}
    public void onExecuteWrite(BluetoothDevice d, int id, boolean execute) {}
    public void onNotificationSent(BluetoothDevice d, int status) {}
  }`);
  ble("BluetoothGattService", `{
    public static final int SERVICE_TYPE_PRIMARY = 0;
    private final UUID id;
    private final Map<UUID,BluetoothGattCharacteristic> table = new HashMap<>();
    public BluetoothGattService(UUID id, int type) { this.id = id; }
    public UUID getUuid() { return id; }
    public void addCharacteristic(BluetoothGattCharacteristic c) { table.put(c.getUuid(), c); }
    public BluetoothGattCharacteristic getCharacteristic(UUID id) { return table.get(id); }
    BluetoothGattService copy() {
      BluetoothGattService result = new BluetoothGattService(id, 0);
      for (BluetoothGattCharacteristic c : table.values()) result.addCharacteristic(c.copy());
      return result;
    }
  }`);
  ble("BluetoothGattCharacteristic", `{
    public static final int PROPERTY_WRITE = 8, PROPERTY_NOTIFY = 16, PERMISSION_WRITE = 16, WRITE_TYPE_DEFAULT = 2;
    private final UUID id;
    private final int flags;
    private final Map<UUID,BluetoothGattDescriptor> descriptors = new HashMap<>();
    private byte[] value;
    int type;
    public BluetoothGattCharacteristic(UUID id, int flags, int permissions) { this.id = id; this.flags = flags; }
    public UUID getUuid() { return id; }
    public int getProperties() { return flags; }
    public void addDescriptor(BluetoothGattDescriptor d) { descriptors.put(d.getUuid(), d); }
    public BluetoothGattDescriptor getDescriptor(UUID id) { return descriptors.get(id); }
    public void setWriteType(int t) { type = t; }
    public boolean setValue(byte[] bytes) { value = bytes.clone(); return true; }
    public byte[] getValue() { return value; }
    BluetoothGattCharacteristic copy() {
      BluetoothGattCharacteristic result = new BluetoothGattCharacteristic(id, flags, 0);
      for (UUID uuid : descriptors.keySet()) result.addDescriptor(new BluetoothGattDescriptor(uuid, 0));
      return result;
    }
  }`);
  ble("BluetoothGattDescriptor", `{
    public static final int PERMISSION_READ = 1, PERMISSION_WRITE = 16;
    public static final byte[] ENABLE_NOTIFICATION_VALUE = {1, 0}, DISABLE_NOTIFICATION_VALUE = {0, 0};
    private final UUID id;
    byte[] value;
    public BluetoothGattDescriptor(UUID id, int permissions) { this.id = id; }
    public UUID getUuid() { return id; }
    public boolean setValue(byte[] bytes) { value = bytes.clone(); return true; }
  }`);
};
