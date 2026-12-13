"use strict";

// Reuse the project's in-memory Android radio and clock, in a temporary
// directory only. Add the public APIs exercised by this particular APK.
const { readFileSync, writeFileSync, copyFileSync } = require("node:fs");
const { join } = require("node:path");
const dir = process.argv[2];
const topology = join(__dirname, "../../../chain/tests/topology");
require(join(topology, "android.cjs"))(dir);
const file = name => join(dir, name + ".java");
for (const name of ["BluetoothDevice", "BluetoothGatt", "BluetoothGattServer", "Handler", "Looper", "Context"])
  copyFileSync(join(topology, "radio", name + ".java"), file(name));

function replace(name, needle, replacement) {
  const data = readFileSync(file(name), "utf8");
  if (!data.includes(needle)) throw Error("Contract schimbat în " + name);
  writeFileSync(file(name), data.replace(needle, replacement));
}
function methods(name, body) {
  const needle = "class " + name + " {";
  replace(name, needle, needle + "\n" + body + "\n");
}
function source(pkg, name, body) {
  writeFileSync(file(name), `package android.${pkg};
import android.os.*;
import android.content.*;
import java.util.*;
public class ${name} ${body}\n`);
}

require("./coded.cjs")({ methods, replace, source });
replace("BluetoothDevice", "System.out.println(name + \" \" + message);", "");
methods("BluetoothAdapter", `
    public boolean isMultipleAdvertisementSupported() { return true; }
    public boolean isOffloadedFilteringSupported() { return true; }
    public boolean isOffloadedScanBatchingSupported() { return true; }
    public boolean isLe2MPhySupported() { assert Build.VERSION.SDK_INT >= 26; return true; }
    public boolean isLeCodedPhySupported() { assert Build.VERSION.SDK_INT >= 26; return host.coded; }
    public boolean isLeExtendedAdvertisingSupported() { assert Build.VERSION.SDK_INT >= 26; return host.extended; }
    public boolean isLePeriodicAdvertisingSupported() { assert Build.VERSION.SDK_INT >= 26; return false; }
`);
methods("BluetoothGattCallback", `
    public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {}
    public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] bytes, int status) {}
    public void onPhyRead(BluetoothGatt g, int tx, int rx, int status) {}
    public void onPhyUpdate(BluetoothGatt g, int tx, int rx, int status) {}
`);
methods("BluetoothGattServerCallback", `
    public void onPhyRead(BluetoothDevice d, int tx, int rx, int status) {}
    public void onPhyUpdate(BluetoothDevice d, int tx, int rx, int status) {}
`);
methods("BluetoothGattCharacteristic", "public static final int PROPERTY_READ = 2, PERMISSION_READ = 1;");
methods("BluetoothGattServer", `
    public void readPhy(BluetoothDevice d) {
        assert android.os.Build.VERSION.SDK_INT >= 26;
        host.callbacks.post(() -> callback.onPhyRead(d, d.rx, d.tx, 0));
    }
`);
replace("BluetoothGattServer", "respond(id, status)", "respond(id, status, data)");
replace("BluetoothGatt", "boolean respond(int id, int status) {",
  "boolean respond(int id, int status, byte[] data) { reply = data;");
methods("BluetoothGatt", `
    public static final int CONNECTION_PRIORITY_HIGH = 1;
    public static int priority, preference, notifies, writes, dropAfter = -1;
    public static boolean refuse, priorityError;
    private byte[] reply;
    public boolean readCharacteristic(BluetoothGattCharacteristic c) {
        int id = begin(status -> {
            if (Build.VERSION.SDK_INT >= 33) callback.onCharacteristicRead(this, c, reply, status);
            else { c.setValue(reply); callback.onCharacteristicRead(this, c, status); }
        });
        server.host.callbacks.postDelayed(() -> server.callback.onCharacteristicReadRequest(
            client, id, 0, server.service.getCharacteristic(c.getUuid())), 1);
        return true;
    }
    private int reads;
    public void readPhy() {
        assert Build.VERSION.SDK_INT >= 26;
        if (++reads == client.skipRead) return;
        if (reads == client.throwRead) throw new UnsupportedOperationException();
        int status = reads == client.badRead ? 1 : 0;
        int rx = reads == client.changeRx ? 1 : client.rx;
        worker.post(() -> callback.onPhyRead(this, client.tx, rx, status));
    }
    public void setPreferredPhy(int tx, int rx, int options) {
        assert Build.VERSION.SDK_INT >= 26 && tx == rx && options == 0;
        if (client.refusePreference) throw new UnsupportedOperationException();
        preference = tx;
        if (client.updateStatus >= 0)
            worker.post(() -> callback.onPhyUpdate(this, client.tx, client.rx, client.updateStatus));
    }
    public boolean requestConnectionPriority(int value) {
        assert value == CONNECTION_PRIORITY_HIGH;
        priority++;
        if (priorityError) throw new UnsupportedOperationException();
        return !refuse;
    }
`);
replace("BluetoothGatt", "if (type != BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT)",
  "if (value.length == 18) writes++; if (type != BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT)");
replace("BluetoothGatt", "if (Build.VERSION.SDK_INT >= 33) callback.onCharacteristicChanged",
  "if (++notifies > dropAfter && dropAfter >= 0) return; if (Build.VERSION.SDK_INT >= 33) callback.onCharacteristicChanged");
replace("Manifest", 'BLUETOOTH_CONNECT = "connect"', 'BLUETOOTH_CONNECT = "connect", BLUETOOTH_ADVERTISE = "adv"');
methods("Intent", `
    private final Map<String,Object> fields = new HashMap<>();
    public Intent() {}
    public Intent putExtra(String key, Object value) { fields.put(key, value); return this; }
    public String getStringExtra(String key) { return (String)fields.get(key); }
    public int getIntExtra(String key, int fallback) { return (Integer)fields.getOrDefault(key, fallback); }
    public boolean getBooleanExtra(String key, boolean fallback) { return (Boolean)fields.getOrDefault(key, fallback); }
`);
source("os", "Bundle", `{
    private final Map<String,Object> fields = new HashMap<>();
    public void putString(String key, String value) { fields.put(key, value); }
    public String getString(String key, String fallback) { return (String)fields.getOrDefault(key, fallback); }
    public void putInt(String key, int value) { fields.put(key, value); }
    public int getInt(String key) { return (Integer)fields.getOrDefault(key, 0); }
    public void putBoolean(String key, boolean value) { fields.put(key, value); }
    public boolean getBoolean(String key) { return (Boolean)fields.getOrDefault(key, false); }
}`);
source("util", "Base64", `{
    public static final int NO_WRAP = 2;
    public static String encodeToString(byte[] data, int flags) { return java.util.Base64.getEncoder().encodeToString(data); }
    public static byte[] decode(String data, int flags) { return java.util.Base64.getDecoder().decode(data); }
}`);
source("util", "Log", `{
    public static final List<String> lines = new ArrayList<>();
    public static void i(String tag, String line) {
        assert tag.equals("VoostHop");
        assert !line.matches(".*([A-Za-z0-9+/]{32}|([0-9a-fA-F]{2}:){5}|[0-9]{12}).*");
        lines.add(line);
    }
}`);
source("graphics", "Color", "{ public static int rgb(int r, int g, int b) { return 0; } }");
source("graphics", "Insets", `{
    public final int left, top, right, bottom;
    public Insets(int l, int t, int r, int b) { left=l; top=t; right=r; bottom=b; }
}`);
source("view", "WindowInsets", `{
    public static class Type {
        public static int systemBars() { return 7; }
        public static int displayCutout() { return 128; }
    }
    private final android.graphics.Insets safe;
    public WindowInsets(int l, int t, int r, int b) { safe = new android.graphics.Insets(l,t,r,b); }
    public android.graphics.Insets getInsetsIgnoringVisibility(int types) {
        assert types == (Type.systemBars() | Type.displayCutout());
        return safe;
    }
}`);
source("view", "WindowInsetsController", `{
    public static final int APPEARANCE_LIGHT_STATUS_BARS = 8, APPEARANCE_LIGHT_NAVIGATION_BARS = 16;
    public int flags;
    public void setSystemBarsAppearance(int value, int mask) { flags = (flags & ~mask) | (value & mask); }
}`);
source("view", "View", `{
    public interface OnApplyWindowInsetsListener { WindowInsets onApplyWindowInsets(View v, WindowInsets w); }
    public OnApplyWindowInsetsListener listener;
    public int[] padding;
    private WindowInsetsController controller;
    public void setOnApplyWindowInsetsListener(OnApplyWindowInsetsListener l) { listener = l; }
    public void setPadding(int l, int t, int r, int b) { padding = new int[] {l,t,r,b}; }
    public WindowInsetsController getWindowInsetsController() {
        if (controller == null) controller = new WindowInsetsController();
        return controller;
    }
}`);
source("widget", "FrameLayout", `extends android.view.View {
    public FrameLayout(Context c) {}
    public void setBackgroundColor(int color) {}
    public void addView(android.view.View view) {}
}`);
source("view", "WindowManager", `{
    public static class LayoutParams { public static final int FLAG_KEEP_SCREEN_ON = 1; }
    public void addFlags(int flags) {}
    public void clearFlags(int flags) {}
}`);
source("app", "Activity", `extends Context {
    public void onCreate(Bundle b) {}
    protected void onSaveInstanceState(Bundle b) {}
    protected void onNewIntent(Intent i) {}
    protected void onStop() {}
    public void onRequestPermissionsResult(int n, String[] p, int[] r) {}
    public void requestPermissions(String[] p, int n) {
        assert hardware.deny;
        onRequestPermissionsResult(n, p, new int[] {-1});
    }
    public android.widget.FrameLayout frame;
    public final List<android.widget.TextView> labels = new ArrayList<>();
    public void setContentView(android.widget.FrameLayout v) { frame = v; }
    public int targetSdkVersion = 36;
    public Activity getApplicationInfo() { return this; }
    public Activity getResources() { return this; }
    public Activity getDisplayMetrics() { return this; }
    public float density = 1;
    public android.view.WindowManager getWindow() { return new android.view.WindowManager(); }
    public Looper getMainLooper() { return hardware.main; }
    public Intent getIntent() { return new Intent(); }
}`);
source("widget", "TextView", `{
    public TextView(Context c) { ((android.app.Activity)c).labels.add(this); }
    private String text = "";
    public void setText(String s) { text = s; }
    public String getText() { return text; }
    public void setTextSize(int n) {}
    public void setTextColor(int n) {}
    public void setPadding(int a, int b, int c, int d) {}
    public void setTextIsSelectable(boolean v) {}
}`);
source("widget", "Button", `extends TextView {
    public Button(Context c) { super(c); }
    private boolean enabled = true;
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean v) { enabled = v; }
    public void setAllCaps(boolean v) {}
    public void setSingleLine(boolean v) {}
    private java.util.function.Consumer<Button> click;
    public void setOnClickListener(java.util.function.Consumer<Button> listener) { click = listener; }
    public void performClick() { if (enabled) click.accept(this); }
}`);
source("widget", "LinearLayout", `extends android.view.View {
    public static final int HORIZONTAL = 0, VERTICAL = 1;
    public static class LayoutParams { public LayoutParams(int width, int height, float weight) {} }
    private int orientation;
    public LinearLayout(Context c) {}
    public int getOrientation() { return orientation; }
    public void setOrientation(int n) { orientation = n; }
    public void addView(Object view) {}
    public void addView(Object view, LayoutParams params) {}
}`);
source("widget", "ScrollView", "extends LinearLayout { public ScrollView(Context c) { super(c); } }");
source("widget", "RadioButton", `extends Button {
    public RadioButton(Context c) { super(c); }
    RadioGroup group;
    public void setMinimumHeight(int height) { assert height >= 48; }
    public void setChecked(boolean checked) { if (checked) group.check(this); }
    public boolean isChecked() { return group.checked == this; }
    @Override public void performClick() { if (isEnabled()) setChecked(true); }
}`);
source("widget", "RadioGroup", `extends LinearLayout {
    public RadioGroup(Context c) { super(c); }
    RadioButton checked;
    private java.util.function.BiConsumer<RadioGroup,Integer> listener;
    public void setOnCheckedChangeListener(java.util.function.BiConsumer<RadioGroup,Integer> l) { listener = l; }
    public void addView(Object view, LayoutParams params) { ((RadioButton)view).group = this; }
    void check(RadioButton button) {
        checked = button;
        if (listener != null) listener.accept(this, 1);
    }
}`);
