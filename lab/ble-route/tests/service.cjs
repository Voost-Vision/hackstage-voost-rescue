"use strict";

// Only one Android application per JVM has a UI. Other phones keep the independent
// GATT managers from android.cjs. Tests control delivery of commands and permissions.
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");

module.exports = ({ dir, edit, extend }) => {
  function source(pkg, name, body) {
    writeFileSync(join(dir, name + ".java"), `package android${pkg ? "." + pkg : ""};
import android.app.*;
import android.content.*;
import android.os.*;
import java.util.*;
public ${body}\n`);
  }
  edit("Manifest", ['ACCESS_FINE_LOCATION = "fine"', 'ACCESS_FINE_LOCATION = "fine", POST_NOTIFICATIONS = "post", BLUETOOTH_ADVERTISE = "advertise"']);
  extend("Context", `
    public java.io.File files;
    public java.io.File getFilesDir() { return files; }
    public static final int RECEIVER_NOT_EXPORTED = 4;
    public static final PowerManager power = new PowerManager();
    public static final android.app.NotificationManager notices = new android.app.NotificationManager();
    public static final android.app.KeyguardManager guard = new android.app.KeyguardManager();
    public static final Set<String> denied = new HashSet<>();`);
  edit("Context", ["String permission) { return 0;", "String permission) { return denied.contains(permission) ? -1 : 0;"],
    ["return type.cast(manager);", `
      if (type == PowerManager.class) return type.cast(power);
      if (type == BatteryManager.class) return type.cast(new BatteryManager());
      if (type == android.app.NotificationManager.class) return type.cast(notices);
      if (type == android.app.KeyguardManager.class) return type.cast(guard);
      return type.cast(getApplicationContext().manager);`]);
  source("content", "ContextWrapper", `class ContextWrapper extends Context {
    public static Context host;
    public static Intent request;
    public static boolean refuseStart;
    public static BroadcastReceiver listener;
    public Context getApplicationContext() { return host; }
    public Intent startService(Intent i) { assert Build.VERSION.SDK_INT < 26; return start(i); }
    public Intent startForegroundService(Intent i) { assert Build.VERSION.SDK_INT >= 26; return start(i); }
    private Intent start(Intent i) {
      if (refuseStart) throw new IllegalStateException();
      assert request == null && i.target.getSimpleName().equals("RelayService");
      return request = i;
    }
    public void registerReceiver(BroadcastReceiver r, IntentFilter f, int flags) {
      assert Build.VERSION.SDK_INT >= 33 && flags == RECEIVER_NOT_EXPORTED;
      listen(r, f);
    }
    public void registerReceiver(BroadcastReceiver r, IntentFilter f) {
      assert Build.VERSION.SDK_INT < 33;
      listen(r, f);
    }
    private void listen(BroadcastReceiver r, IntentFilter f) {
      assert listener == null && f.actions.containsAll(Arrays.asList("on", "off"));
      listener = r;
    }
    public void unregisterReceiver(BroadcastReceiver r) { assert listener == r; listener = null; }
  }`);
  source("content", "Intent", `class Intent {
    public static final String ACTION_SCREEN_OFF = "off", ACTION_SCREEN_ON = "on";
    public final Class<?> target;
    private String action;
    public Intent(Context c, Class<?> target) { this.target = target; }
    public Intent setAction(String s) { action = s; return this; }
    public String getAction() { return action; }
  }`);
  source("content", "IntentFilter", `class IntentFilter {
    final Set<String> actions = new HashSet<>();
    public IntentFilter(String s) { addAction(s); }
    public void addAction(String s) { actions.add(s); }
  }`);
  source("content", "BroadcastReceiver", "abstract class BroadcastReceiver { public abstract void onReceive(Context c, Intent i); }");
  source("os", "Looper", 'class Looper { public static HandlerThread getMainLooper() { return new HandlerThread("main"); } }');
  source("os", "PowerManager", `class PowerManager {
    public static final int PARTIAL_WAKE_LOCK = 1;
    public boolean interactive = true, held;
    public boolean isInteractive() { return interactive; }
    public WakeLock newWakeLock(int type, String tag) { assert type == PARTIAL_WAKE_LOCK; return new WakeLock(); }
    public class WakeLock {
      public boolean isHeld() { return held; }
      public void acquire() { assert !held; held = true; }
      public void release() { assert held; held = false; }
    }
  }`);
  source("app", "KeyguardManager", "class KeyguardManager { public boolean locked; public boolean isKeyguardLocked() { return locked; } }");
  source("app", "NotificationManager", `class NotificationManager {
    public static final int IMPORTANCE_NONE = 0, IMPORTANCE_LOW = 2;
    public boolean enabled = true, blocked;
    private NotificationChannel channel;
    public boolean areNotificationsEnabled() { return enabled; }
    public void createNotificationChannel(NotificationChannel c) { assert Build.VERSION.SDK_INT >= 26; channel = c; }
    public NotificationChannel getNotificationChannel(String id) { assert channel.id.equals(id); return channel; }
  }`);
  source("app", "NotificationChannel", `class NotificationChannel {
    String id;
    public NotificationChannel(String id, String label, int importance) { this.id = id; assert importance == 2; }
    public int getImportance() { return Context.notices.blocked ? 0 : 2; }
  }`);
  source("app", "PendingIntent", `class PendingIntent {
    public static final int FLAG_IMMUTABLE = 1, FLAG_CANCEL_CURRENT = 2;
    private final Intent intent;
    public boolean cancelled;
    private PendingIntent(Intent intent) { this.intent = intent; }
    public static PendingIntent getActivity(Context c, int id, Intent i, int flags) {
      assert flags == FLAG_IMMUTABLE && i.target.getSimpleName().equals("MainActivity");
      return new PendingIntent(i);
    }
    public static PendingIntent getBroadcast(Context c, int id, Intent i, int flags) {
      assert flags == (FLAG_IMMUTABLE | FLAG_CANCEL_CURRENT);
      return new PendingIntent(i);
    }
    public void send() throws Exception {
      if (!cancelled) ((BroadcastReceiver)intent.target.getConstructor().newInstance()).onReceive(ContextWrapper.host, intent);
    }
    public void cancel() { cancelled = true; }
  }`);
  source("app", "Notification", `class Notification {
    public static final int VISIBILITY_PUBLIC = 1, FOREGROUND_SERVICE_IMMEDIATE = 2;
    public PendingIntent stop;
    public String title, text;
    public static class Builder {
      final Notification n = new Notification();
      public Builder(Context c) { assert Build.VERSION.SDK_INT < 26; }
      public Builder(Context c, String channel) { assert Build.VERSION.SDK_INT >= 26; }
      public Builder setForegroundServiceBehavior(int value) { assert Build.VERSION.SDK_INT >= 31 && value == 2; return this; }
      public Builder setSmallIcon(int icon) { return this; }
      public Builder setContentTitle(String s) { n.title = s; return this; }
      public Builder setContentText(String s) { n.text = s; return this; }
      public Builder setContentIntent(PendingIntent i) { return this; }
      public Builder setVisibility(int v) { return this; }
      public Builder setOngoing(boolean v) { assert v; return this; }
      public Builder addAction(int icon, String s, PendingIntent i) { assert s.equals("Oprește releul"); n.stop = i; return this; }
      public Notification build() { return n; }
    }
  }`);
  source("os", "IBinder", "interface IBinder {}");
  source("app", "Service", `abstract class Service extends ContextWrapper {
    public static final int START_NOT_STICKY = 2, STOP_FOREGROUND_REMOVE = 1;
    public Notification notice;
    public boolean stopped, reject;
    public abstract IBinder onBind(Intent i);
    public abstract int onStartCommand(Intent i, int flags, int id);
    public void startForeground(int id, Notification n) {
      if (reject) throw new SecurityException();
      assert notice == null && n.stop != null;
      notice = n;
    }
    public void stopForeground(int flags) { assert flags == STOP_FOREGROUND_REMOVE; notice = null; }
    public void stopSelf() { stopped = true; }
    public boolean stopSelfResult(int id) { stopped = true; return true; }
    public void onDestroy() {}
  }`);

  // Exercise the real Control.call gate. Pipe exports are tested via TraceLog.export.
  source("os", "Binder", "class Binder { public static int uid = 2000; public static int getCallingUid() { return uid; } }");
  source("os", "Process", "class Process { public static final int SHELL_UID = 2000; }");
  source("os", "Bundle", "class Bundle extends HashMap<String, String> { public void putString(String k, String v) { put(k, v); } }");
  source("os", "ParcelFileDescriptor", `class ParcelFileDescriptor {
    public static class AutoCloseOutputStream extends java.io.ByteArrayOutputStream { public AutoCloseOutputStream(ParcelFileDescriptor fd) {} }
  }`);
  source("database", "Cursor", "interface Cursor {}");
  source("net", "Uri", "class Uri {}");
  source("content", "ContentValues", "class ContentValues {}");
  source("content", "ContentProvider", `abstract class ContentProvider {
    public Context getContext() { return ContextWrapper.host; }
    public abstract boolean onCreate();
    public abstract Bundle call(String method, String arg, Bundle extras);
    public abstract ParcelFileDescriptor openFile(android.net.Uri u, String mode) throws java.io.FileNotFoundException;
    public abstract String getType(android.net.Uri u);
    public abstract android.database.Cursor query(android.net.Uri u, String[] p, String s, String[] a, String o);
    public abstract android.net.Uri insert(android.net.Uri u, ContentValues v);
    public abstract int delete(android.net.Uri u, String s, String[] a);
    public abstract int update(android.net.Uri u, ContentValues v, String s, String[] a);
    public interface Writer { void write(ParcelFileDescriptor d, android.net.Uri u, String type, Bundle b, Context c); }
    protected ParcelFileDescriptor openPipeHelper(android.net.Uri u, String type, Bundle b, Context c, Writer w) { throw new AssertionError(); }
  }`);

  // Minimal screen model. It retains labels and selections, without rendering.
  source("", "R", `class R {
    public static class drawable { public static int stat_sys_data_bluetooth, ic_delete; }
    public static class layout { public static int simple_spinner_item, simple_spinner_dropdown_item; }
  }`);
  source("graphics", "Typeface", "class Typeface { public static Typeface DEFAULT_BOLD; }");
  source("app", "Activity", `class Activity extends ContextWrapper {
    public String[] asked;
    public final List<android.widget.TextView> labels = new ArrayList<>();
    public final List<android.widget.Spinner> spinners = new ArrayList<>();
    public float density = 1;
    public Activity getResources() { return this; }
    public Activity getDisplayMetrics() { return this; }
    public void onCreate(Bundle b) {}
    protected void onResume() {}
    protected void onPause() {}
    protected void onStop() {}
    public void requestPermissions(String[] p, int code) { assert code == 1; asked = p; }
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {}
  }`);
  source("view", "View", `class View {
    private boolean enabled = true;
    public void setEnabled(boolean v) { enabled = v; }
    public boolean isEnabled() { return enabled; }
    public void setPadding(int l, int t, int r, int b) {}
    public void setMinimumHeight(int n) {}
    public void setMinHeight(int n) {}
  }`);
  source("widget", "LinearLayout", `class LinearLayout extends android.view.View {
    public static final int VERTICAL = 1;
    public static class LayoutParams { public LayoutParams(int w, int h, float weight) {} }
    public LinearLayout(Context c) {}
    public void setOrientation(int n) {}
    public void addView(Object v, Object... p) {}
  }`);
  source("widget", "ScrollView", "class ScrollView extends LinearLayout { public ScrollView(Context c) { super(c); } }");
  source("widget", "TextView", `class TextView extends android.view.View {
    public String text;
    public TextView(Context c) { ((Activity)c).labels.add(this); }
    public void setText(String s) { text = s; }
    public void setTextSize(int n) {}
    public void setTextColor(int n) {}
    public void setTypeface(android.graphics.Typeface t) {}
  }`);
  source("widget", "Button", `class Button extends TextView {
    public Button(Context c) { super(c); }
    public void setSingleLine(boolean v) {}
    private java.util.function.Consumer<Button> click;
    public void setOnClickListener(java.util.function.Consumer<Button> f) { click = f; }
    public void performClick() { assert isEnabled(); click.accept(this); }
  }`);
  source("widget", "CheckBox", `class CheckBox extends Button {
    public CheckBox(Context c) { super(c); }
    private boolean checked;
    public void setChecked(boolean v) { checked = v; }
    public boolean isChecked() { return checked; }
  }`);
  source("widget", "ArrayAdapter", `class ArrayAdapter<T> {
    final T[] values;
    public ArrayAdapter(Context c, int id, T[] values) { this.values = values; }
    public void setDropDownViewResource(int n) {}
  }`);
  source("widget", "AdapterView", `class AdapterView<T> extends android.view.View {
    public interface OnItemSelectedListener {
      void onItemSelected(AdapterView<?> v, android.view.View item, int position, long id);
      void onNothingSelected(AdapterView<?> v);
    }
  }`);
  source("widget", "Spinner", `class Spinner extends AdapterView<Object> {
    public Spinner(Context c) { ((Activity)c).spinners.add(this); }
    private ArrayAdapter<?> adapter;
    private int index;
    private OnItemSelectedListener listener;
    public void setAdapter(ArrayAdapter<?> a) { adapter = a; }
    public void setContentDescription(String s) {}
    public void setOnItemSelectedListener(OnItemSelectedListener l) { listener = l; }
    public void setSelection(int i) { index = i; listener.onItemSelected(this, null, i, 0); }
    public int getSelectedItemPosition() { return index; }
    public Object getSelectedItem() { return adapter.values[index]; }
  }`);
};
