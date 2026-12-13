"use strict";

// Deliberately allow mismatched reports and PHYs. A request never sets the simulated link PHY.
module.exports = ({ methods, replace, source }) => {
  methods("BluetoothDevice", `
    public static final int PHY_OPTION_NO_PREFERRED = 0, PHY_LE_CODED = 3, PHY_LE_CODED_MASK = 4;
    public boolean coded = true, extended = true, enabled = true, busy, deny, refusePreference;
    public int tx = 1, rx = 1, skipRead, badRead, throwRead, changeRx, updateStatus = -1;
    public int scanError, adError, scans, connections, connectMask, sets, stopped;
    public ScanSettings settings;
    public java.util.function.Consumer<ScanResult> report = r -> {};
    private AdvertisingSetCallback set;
    public void startSet(AdvertisingSetParameters params, AdvertiseData ad, AdvertisingSetCallback cb) {
        assert Build.VERSION.SDK_INT >= 26 && extended && coded;
        assert advertising == null && set == null && ad.ids.size() == 1;
        sets++;
        set = cb;
        callbacks.postDelayed(() -> {
            if (set != cb) return;
            if (adError != 0) { cb.onAdvertisingSetStarted(null, 0, adError); return; }
            data = ad;
            connectable = params.connectable;
            cb.onAdvertisingSetStarted(new AdvertisingSet(), 1, 0);
            for (BluetoothDevice peer : neighbors.keySet()) peer.observe(this);
        }, 1);
    }
    public void stopSet(AdvertisingSetCallback cb) {
        assert set == cb;
        set = null;
        data = null;
        stopped++;
        callbacks.post(() -> cb.onAdvertisingSetStopped(new AdvertisingSet()));
    }
  `);
  replace("Context", "return PackageManager.PERMISSION_GRANTED;", "return hardware.deny ? -1 : PackageManager.PERMISSION_GRANTED;");
  replace("BluetoothAdapter", "isEnabled() { return true;", "isEnabled() { return host.enabled;");
  replace("BluetoothProfile", "GATT_SERVER = 8", "GATT = 7, GATT_SERVER = 8");
  methods("BluetoothManager", `
    public int getConnectionState(BluetoothDevice d, int profile) {
        assert profile == BluetoothProfile.GATT;
        return host.busy || d.server.clients.containsKey(host) ? 2 : 0;
    }
  `);
  replace("BluetoothDevice", "client.log(\"connect \" + name);", `
        assert !auto && transport == TRANSPORT_LE;
        client.connections++;
        client.connectMask = phy;`);
  methods("SystemClock", "public static long elapsedRealtimeNanos() { return Looper.now * 1000000; }");
  methods("ScanResult", `
    public long timestamp = SystemClock.elapsedRealtimeNanos();
    public boolean legacy = true;
    public int primary = 1, secondary;
    public long getTimestampNanos() { return timestamp; }
    public boolean isLegacy() { return legacy; }
    public int getPrimaryPhy() { return primary; }
    public int getSecondaryPhy() { return secondary; }
  `);
  replace("ScanResult", "private final boolean connectable", "public boolean connectable");
  replace("BluetoothDevice", "ScanCallback target = scanner;", `
        if (peer.set != null) {
            if (settings.legacy) return;
            result.legacy = false;
            result.primary = result.secondary = 3;
        }
        report.accept(result);
        ScanCallback target = scanner;`);
  source("bluetooth.le", "ScanSettings", `{
    public static final int SCAN_MODE_LOW_LATENCY = 2;
    public boolean legacy = true;
    public int phy;
    public static class Builder {
        private final ScanSettings s = new ScanSettings();
        public Builder setScanMode(int m) { assert m == SCAN_MODE_LOW_LATENCY; return this; }
        public Builder setLegacy(boolean b) { assert Build.VERSION.SDK_INT >= 26; s.legacy = b; return this; }
        public Builder setPhy(int p) { assert Build.VERSION.SDK_INT >= 26; s.phy = p; return this; }
        public ScanSettings build() { return s; }
    }
  }`);
  replace("BluetoothLeScanner", "host.scan(filters.get(0), callback);", `
      host.settings = settings;
      host.scans++;
      if (host.scanError != 0) callback.onScanFailed(host.scanError);
      else host.scan(filters.get(0), callback);`);
  source("bluetooth.le", "AdvertisingSet", "{}");
  source("bluetooth.le", "AdvertisingSetCallback", `{
    public static final int ADVERTISE_SUCCESS = 0;
    public void onAdvertisingSetStarted(AdvertisingSet set, int txPower, int status) {}
    public void onAdvertisingSetStopped(AdvertisingSet set) {}
  }`);
  source("bluetooth.le", "AdvertisingSetParameters", `{
    public static final int INTERVAL_LOW = 160, TX_POWER_HIGH = 1;
    public boolean connectable, scannable, legacy;
    public int primary, secondary;
    public static class Builder {
        private final AdvertisingSetParameters s = new AdvertisingSetParameters();
        public Builder setLegacyMode(boolean b) { s.legacy = b; return this; }
        public Builder setScannable(boolean b) { s.scannable = b; return this; }
        public Builder setConnectable(boolean b) { s.connectable = b; return this; }
        public Builder setPrimaryPhy(int p) { s.primary = p; return this; }
        public Builder setSecondaryPhy(int p) { s.secondary = p; return this; }
        public Builder setInterval(int i) { return this; }
        public Builder setTxPowerLevel(int p) { return this; }
        public AdvertisingSetParameters build() {
            assert !s.legacy && s.connectable && !s.scannable && s.primary == 3 && s.secondary == 3;
            return s;
        }
    }
  }`);
  methods("BluetoothLeAdvertiser", `
    public void startAdvertisingSet(AdvertisingSetParameters params, AdvertiseData ad,
            AdvertiseData scan, Object periodic, AdvertiseData periodicData, AdvertisingSetCallback cb) {
        assert scan == null && periodic == null && periodicData == null;
        host.startSet(params, ad, cb);
    }
    public void stopAdvertisingSet(AdvertisingSetCallback cb) { host.stopSet(cb); }
  `);
};
