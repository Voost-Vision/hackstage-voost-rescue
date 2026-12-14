"use strict";

// Combine the repository's client and server JVM doubles in one virtual process.
// Keep GATT callbacks explicit so a test can remove one link at any time.
const { readFileSync, writeFileSync, mkdirSync, copyFileSync } = require("node:fs");
const { join } = require("node:path");
const dir = join(process.argv[2], "android");
const server = join(process.argv[2], "server");
mkdirSync(dir);
mkdirSync(server);
require("../../../tests/RelayChoiceAndroid.cjs")(dir);
for (const file of require("../../../chain/tests/auto-server/Android25.cjs")(server)) {
  const name = file.split("/").pop();
  if (/^(Advertise.*|Bluetooth(LeAdvertiser|Manager|Profile|Gatt(Server.*|Characteristic|Descriptor|Service)))\.java$/.test(name))
    copyFileSync(file, join(dir, name));
}
function edit(name, ...changes) {
  const path = join(dir, name + ".java");
  let text = readFileSync(path, "utf8");
  for (const [from, to] of changes) {
    if (!text.includes(from)) throw new Error(name + " · lipsește " + from);
    text = text.replaceAll(from, to);
  }
  writeFileSync(path, text);
}
function extend(name, body) { edit(name, ["class " + name + " {", "class " + name + " { " + body]); }

edit("Handler", ["void post(Runnable", "boolean post(Runnable"], ["else postDelayed(action, 0);", "else postDelayed(action, 0); return true;"]);
edit("HandlerThread", ["Handler.queue.clear();", ""]);
edit("AdvertiseData", ["id.value", "id.getUuid()"]);
extend("ScanFilter", "public UUID service;");
extend("BluetoothLeScanner", "public UUID service;");
edit("BluetoothLeScanner", ["active = callback;", "service = filters.get(0).service; active = callback;"]);
edit("ScanFilter", ["public Builder setServiceUuid(ParcelUuid uuid) {", "private final ScanFilter filter = new ScanFilter(); public Builder setServiceUuid(ParcelUuid uuid) { filter.service = uuid.getUuid();"], ["return new ScanFilter();", "return filter;"]);
extend("BluetoothAdapter", `
    private final BluetoothLeAdvertiser ad = new BluetoothLeAdvertiser();
    public BluetoothLeAdvertiser getBluetoothLeAdvertiser() { return ad; }
    public boolean isLe2MPhySupported() { assert Build.VERSION.SDK_INT >= 26; return true; }
    public boolean isLeCodedPhySupported() { assert Build.VERSION.SDK_INT >= 26; return true; }`);
extend("BluetoothDevice", "public BluetoothGattCallback callback;");
edit("BluetoothDevice", ["return link = new BluetoothGatt();", "this.callback = callback; return link = new BluetoothGatt();"]);
extend("BluetoothGattCallback", `
    public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {}
    public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value, int status) {}`);
extend("BluetoothGattCharacteristic", `
    public static final int PROPERTY_READ = 2, PERMISSION_READ = 1, WRITE_TYPE_DEFAULT = 2;
    public void setWriteType(int type) { assert type == 2; }
    public int getProperties() { return properties; }
    public BluetoothGattDescriptor getDescriptor(UUID id) { return cccd.getUuid().equals(id) ? cccd : null; }
    public byte[] getValue() { return value; }`);
extend("BluetoothGattDescriptor", "public boolean setValue(byte[] bytes) { return Arrays.equals(bytes, ENABLE_NOTIFICATION_VALUE); }");
extend("BluetoothGattService", `
    public BluetoothGattCharacteristic getCharacteristic(UUID id) {
      return input.getUuid().equals(id) ? input : output.getUuid().equals(id) ? output : null;
    }`);
edit("BluetoothGattService", ["c.properties == BluetoothGattCharacteristic.PROPERTY_WRITE", "(c.properties & BluetoothGattCharacteristic.PROPERTY_WRITE) != 0"]);
extend("BluetoothGatt", `
    public static final int GATT_REQUEST_NOT_SUPPORTED = 6, GATT_INVALID_OFFSET = 7;
    public static final int CONNECTION_PRIORITY_HIGH = 1;
    public int priorityCalls;
    public boolean allowPriority = true;
    public RuntimeException priorityFailure;
    public boolean missingPriority;
    public boolean requestConnectionPriority(int priority) {
      priorityCalls++;
      assert !closed && priority == CONNECTION_PRIORITY_HIGH && priorityCalls == 1;
      if (missingPriority) throw new NoSuchMethodError();
      if (priorityFailure != null) throw priorityFailure;
      return allowPriority;
    }`);
edit("BluetoothGatt",
    ["public final BluetoothGattService service = new BluetoothGattService();", `
      public BluetoothGattService service;
      public boolean read, subscribed;
      public boolean readCharacteristic(BluetoothGattCharacteristic c) { return read = c == service.input; }`],
    ["return service;", "return service.getUuid().equals(id) ? service : null;"],
    ["service.tx", "service.input"],
    ["writeDescriptor(BluetoothGattDescriptor d, byte[] bytes) { return 0;", "writeDescriptor(BluetoothGattDescriptor d, byte[] bytes) { assert d.setValue(bytes); subscribed = true; return 0;"],
    ["writeDescriptor(BluetoothGattDescriptor d) { return true;", "writeDescriptor(BluetoothGattDescriptor d) { return subscribed = true;"]);
extend("BluetoothGattServer", "public byte[] response;");
edit("BluetoothGattServer", ["lastStatus = status;", "lastStatus = status; response = value;"],
    ['throw new AssertionError("API 33 pe Android 7.1.1");', "assert Build.VERSION.SDK_INT >= 33; c.setValue(v); return notifyCharacteristicChanged(d, c, confirm) ? 0 : 1;"]);

if (process.argv[3] === "--service") require("./service.cjs")({ dir, edit, extend });
