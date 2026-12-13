"use strict";

const { join } = require("node:path");
const { writeFileSync, mkdtempSync, rmSync, existsSync } = require("node:fs");
const { execFileSync } = require("node:child_process");
const { homedir, tmpdir } = require("node:os");

// JVM doubles for the Android entry points used by the real activity. Neither
// radio connects to anything. No emulator, server or Android installation.
module.exports = dir => {
  const sources = [];
  function source(pkg, declaration) {
    const name = declaration.match(/(?:class|interface) (\w+)/)[1];
    const file = join(dir, name + ".java");
    writeFileSync(file, `package ${pkg};
      import android.os.*;
      import android.location.*;
      import android.webkit.*;
      import java.util.*;
      import java.util.concurrent.Executor;
      ${declaration}`);
    sources.push(file);
  }
  const android = (pkg, declaration) => source("android." + pkg, "public " + declaration);
  const local = declaration => source("ro.voost.mesh", declaration);

  source("android", `public class Manifest { public static class permission {
    public static final String ACCESS_FINE_LOCATION="fine", ACCESS_COARSE_LOCATION="coarse",
      BLUETOOTH_CONNECT="connect", BLUETOOTH_SCAN="scan", BLUETOOTH_ADVERTISE="advertise",
      POST_NOTIFICATIONS="notifications";
  }}`);
  android("content.pm", "class PackageManager { public static final int PERMISSION_GRANTED=0; }");
  android("content", "class Context {}");
  android("content", `abstract class BroadcastReceiver {
    public abstract void onReceive(Context context,Intent intent);
  }`);
  android("content", `class IntentFilter {
    public IntentFilter(String action){assert LocationManager.MODE_CHANGED_ACTION.equals(action);}
  }`);
  android("content", `class Intent {
    private final boolean enabled;
    public Intent(boolean value){enabled=value;}
    public String getAction(){return LocationManager.MODE_CHANGED_ACTION;}
    public boolean getBooleanExtra(String key,boolean fallback){
      assert LocationManager.EXTRA_LOCATION_ENABLED.equals(key);
      return enabled;
    }
  }`);
  android("graphics", "class Bitmap {}");
  android("graphics", "class Color { public static int rgb(int r,int g,int b){return 0;} }");
  android("view", "class WindowManager { public static class LayoutParams { public static final int FLAG_KEEP_SCREEN_ON=1; } }");
  android("view", `class ViewGroup {
    public void removeView(WebView view) {
      assert view.parent==this && !view.destroyed;
      view.parent=null;
    }
  }`);
  android("widget", `class Button {
    public Button(android.app.Activity activity){}
    public void setText(String text){assert !text.isEmpty();}
    private java.util.function.Consumer<Button> click;
    public void setOnClickListener(java.util.function.Consumer<Button> listener){click=listener;}
    public void performClick(){click.accept(this);}
  }`);
  android("os", "class Bundle {}");
  android("os", "class Build { public static class VERSION { public static int SDK_INT=33; } }");
  android("os", `class Looper {
    boolean stopped;
    public static boolean deferWorker;
    public static boolean inWorker;
    private static final Looper main=new Looper();
    public static Looper getMainLooper(){return main;}
    void dispatch(Runnable action){
      boolean previous=inWorker;
      inWorker=this!=main;
      try { if(!stopped) action.run(); } finally { inWorker=previous; }
    }
  }`);
  // Both loopers advance on the test clock. Interleavings are controlled by
  // delaying UI dispatch, without any real Android threads.
  android("os", `class HandlerThread {
    private final Looper worker=new Looper();
    public static int running;
    public HandlerThread(String name){}
    public void start(){running++;new Handler(worker).post(this::onLooperPrepared);}
    protected void onLooperPrepared(){}
    public Looper getLooper(){return worker;}
    public boolean quit(){assert !worker.stopped;worker.stopped=true;running--;return true;}
  }`);
  android("os", `class SystemClock {
    public static long now = 500_000_000_000L;
    public static long elapsedRealtimeNanos() { return now; }
    public static long elapsedRealtime() { return now/1_000_000L; }
    public static void advance(long ms) {
      long end = now + ms*1_000_000L;
      while (!Handler.queue.isEmpty() && Handler.queue.firstKey() <= end/1_000_000L) {
        now = Math.max(now, Handler.queue.firstKey()*1_000_000L);
        Handler.queue.pollFirstEntry().getValue().forEach(r -> {
          r.owner.looper.dispatch(r.action);
        });
      }
      now = end;
    }
  }`);
  android("os", `class Handler {
    static final TreeMap<Long,List<Job>> queue = new TreeMap<>();
    static class Job {
      Handler owner; Runnable action;
      Job(Handler h, Runnable r){owner=h;action=r;}
    }
    final Looper looper;
    public Handler(Looper looper) {this.looper=looper;}
    public void post(Runnable action){
      if(looper!=Looper.getMainLooper() && !Looper.deferWorker)looper.dispatch(action);
      else postDelayed(action,0);
    }
    public void postDelayed(Runnable action,long ms) {
      queue.computeIfAbsent(SystemClock.elapsedRealtime()+ms,t->new ArrayList<>()).add(new Job(this,action));
    }
    public void removeCallbacks(Runnable action) {
      queue.values().forEach(jobs -> jobs.removeIf(j -> j.owner==this && (action==null || j.action==action)));
    }
    public void removeCallbacksAndMessages(Object token){removeCallbacks(null);}
  }`);

  android("os", `class CancellationSignal {
    boolean cancelled;
    public void cancel(){cancelled=true;}
    public boolean isCanceled(){return cancelled;}
  }`);
  android("location", `class Location {
    public long time=SystemClock.now;
    public double lat=10, lon=-20;
    public float accuracy=25;
    public boolean mock, measured=true;
    public double getLatitude(){return lat;}
    public double getLongitude(){return lon;}
    public float getAccuracy(){return accuracy;}
    public long getElapsedRealtimeNanos(){return time;}
    public boolean isMock(){return mock;}
    public boolean hasAccuracy(){return measured;}
  }`);
  android("location", `interface LocationListener {
    void onLocationChanged(Location location);
    void onProviderDisabled(String provider);
  }`);
  android("location", `class LocationRequest {
    public static final long PASSIVE_INTERVAL=Long.MAX_VALUE;
    public static final int QUALITY_HIGH_ACCURACY=100, QUALITY_BALANCED_POWER_ACCURACY=102;
    public final long interval, duration, min;
    public final int quality;
    LocationRequest(Builder b){interval=b.interval;duration=b.duration;min=b.min;quality=b.quality;}
    public static class Builder {
      final long interval;
      long duration, min=-1;
      int quality=QUALITY_BALANCED_POWER_ACCURACY;
      public Builder(long interval){this.interval=interval;}
      public Builder setQuality(int value){quality=value;return this;}
      public Builder setMinUpdateIntervalMillis(long ms){min=ms;return this;}
      public Builder setDurationMillis(long ms){duration=ms;return this;}
      public LocationRequest build(){return new LocationRequest(this);}
    }
  }`);
  android("location", `class LocationManager {
    public static final String MODE_CHANGED_ACTION="mode", EXTRA_LOCATION_ENABLED="locationEnabled";
    public static final String GPS_PROVIDER="gps", PASSIVE_PROVIDER="passive",
      FUSED_PROVIDER="fused", NETWORK_PROVIDER="network";
    public final Map<String,Location> cache=new HashMap<>();
    public final Map<String,LocationListener> listeners=new HashMap<>();
    public final Map<String,LocationRequest> requests=new HashMap<>();
    public final Map<String,Executor> executors=new HashMap<>();
    public final Map<String,Pending> singles=new HashMap<>();
    public final List<Pending> history=new ArrayList<>();
    public final Map<String,Integer> attempts=new HashMap<>();
    private final Map<String,Long> delivered=new HashMap<>();
    public final Set<String> disabled=new HashSet<>();
    public final Map<String,RuntimeException> failures=new HashMap<>();
    public boolean enabled=true;
    public int accesses, mainAccesses;
    public long duration;
    public boolean isLocationEnabled(){if(!Looper.inWorker)mainAccesses++;return enabled;}
    private void check(String operation,String name){
      if(!Looper.inWorker)mainAccesses++;
      attempts.merge(operation+"."+name,1,Integer::sum);
      RuntimeException error=failures.get(operation+"."+name);
      if(error!=null)throw error;
    }
    public boolean isProviderEnabled(String name){check("enabled",name);return enabled && !disabled.contains(name);}
    public Location getLastKnownLocation(String name){accesses++;check("cache",name);return cache.get(name);}
    public void requestLocationUpdates(String name,LocationRequest request,Executor executor,LocationListener l){
      accesses++;
      assert name.equals("gps") || name.equals("passive") || name.equals("fused") || name.equals("network");
      assert !disabled.contains(name);
      assert name.equals("passive") ? request.interval==LocationRequest.PASSIVE_INTERVAL :
          request.interval>0 && request.interval<=1000;
      assert request.duration>0 && request.duration<=120_000;
      check("request",name);
      if(name.equals("fused"))duration=request.duration;
      requests.put(name,request);
      executors.put(name,executor);
      delivered.remove(name);
      listeners.put(name,l);
    }
    // Synthetic delivery policy: apply the explicit minimum with no jitter.
    // Changes to the last-known cache are controlled separately by each case.
    public void emit(String name,Location point){
      LocationRequest request=requests.get(name);
      if(delivered.containsKey(name) && point.time-delivered.get(name)<request.min*1_000_000L)return;
      delivered.put(name,point.time);
      LocationListener target=listeners.get(name);
      executors.get(name).execute(() -> target.onLocationChanged(point));
    }
    public static class Pending {
      public CancellationSignal signal;
      public LocationRequest request;
      final long started=SystemClock.elapsedRealtime();
      Executor executor;
      java.util.function.Consumer<Location> callback;
      // Deliberately allow an already dispatched result through after cancellation.
      public void deliver(Location value){executor.execute(() -> callback.accept(value));}
      public void respond(Location value){
        if(!signal.isCanceled() && SystemClock.elapsedRealtime()-started<request.duration)deliver(value);
      }
    }
    public void getCurrentLocation(String name,LocationRequest r,CancellationSignal signal,
        Executor executor,java.util.function.Consumer<Location> callback){
      accesses++;
      assert name.equals("fused") || name.equals("gps") || name.equals("network");
      assert r.duration>0 && r.duration<=120_000;
      check("current",name);
      Pending p=new Pending();
      p.signal=signal;p.request=r;p.executor=executor;p.callback=callback;
      singles.put(name,p);
      history.add(p);
    }
    public void removeUpdates(LocationListener listener){
      if(!Looper.inWorker)mainAccesses++;
      listeners.values().removeIf(l -> l==listener);
    }
  }`);

  android("app", `class Activity extends android.content.Context {
    public android.content.BroadcastReceiver modeChange;
    public android.content.Intent registerReceiver(android.content.BroadcastReceiver receiver,android.content.IntentFilter filter){
      assert modeChange==null;
      modeChange=receiver;
      return null;
    }
    public void unregisterReceiver(android.content.BroadcastReceiver receiver){
      if(destroyed && modeChange==null)throw new IllegalArgumentException();
      assert modeChange==receiver;
      modeChange=null;
    }
    public WebView contentView;
    public android.widget.Button retry;
    public int pages;
    public boolean destroyed,finishing;
    public LocationManager gps=new LocationManager();
    public Set<String> grants=new HashSet<>();
    public int request=-1;
    public List<String> asked;
    public boolean defer;
    public Queue<Runnable> tasks=new ArrayDeque<>();
    public void runOnUiThread(Runnable r){if(defer)tasks.add(r);else r.run();}
    public void drain(){defer=false;while(!tasks.isEmpty())tasks.remove().run();}
    public void onCreate(Bundle b){}
    protected void onStart(){} protected void onResume(){} protected void onPause(){}
    protected void onStop(){} protected void onDestroy(){destroyed=true;modeChange=null;}
    public boolean isFinishing(){return finishing;} public boolean isDestroyed(){return destroyed;}
    public void setContentView(WebView view){
      assert !destroyed && !finishing && (contentView==null || contentView.destroyed);
      contentView=view;view.parent=new android.view.ViewGroup();retry=null;pages++;
    }
    public void setContentView(android.widget.Button button){
      assert contentView.destroyed && !destroyed && !finishing;
      retry=button;contentView=null;
    }
    public Activity getWindow(){return this;}
    public void addFlags(int flags){} public void setStatusBarColor(int c){}
    public Activity getAssets(){return this;}
    public java.io.InputStream open(String name) throws java.io.IOException{return null;}
    public <T> T getSystemService(Class<T> type){return type.cast(gps);}
    public Executor getMainExecutor(){return this::runOnUiThread;}
    public int checkSelfPermission(String name){return grants.contains(name)?0:-1;}
    public void requestPermissions(String[] names,int code){
      assert request==-1; request=code; asked=Arrays.asList(names);
    }
    public void onRequestPermissionsResult(int code,String[] names,int[] results){
      assert request==code; request=-1;
    }
  }`);
  android("app", `class AlertDialog {
    public static AlertDialog open;
    java.util.function.Consumer<Object> dismissed;
    public java.util.function.BiConsumer<Object,Integer> confirm;
    public void dismiss(){open=null;dismissed.accept(this);}
    public static class Builder {
      final AlertDialog dialog=new AlertDialog();
      public Builder(Activity a){}
      public Builder setTitle(String s){return this;} public Builder setMessage(String s){return this;}
      public Builder setNegativeButton(String s,java.util.function.BiConsumer<Object,Integer> l){return this;}
      public Builder setPositiveButton(String s,java.util.function.BiConsumer<Object,Integer> l){dialog.confirm=l;return this;}
      public Builder setOnCancelListener(java.util.function.Consumer<Object> l){return this;}
      public Builder setOnDismissListener(java.util.function.Consumer<Object> l){dialog.dismissed=l;return this;}
      public AlertDialog show(){open=dialog;return dialog;}
    }
  }`);
  const web = body => android("webkit", body);
  web("@interface JavascriptInterface {}");
  web("interface ValueCallback<T> { void onReceiveValue(T value); }");
  web("class JsResult { public void cancel(){} public void confirm(){} }");
  web("class WebChromeClient { public boolean onJsConfirm(WebView v,String url,String m,JsResult r){return false;} }");
  web("interface WebResourceRequest { String getUrl(); }");
  web("class RenderProcessGoneDetail {}");
  web(`class WebResourceResponse {
    public final String mime;
    public WebResourceResponse(String type,String encoding,java.io.InputStream s){mime=type;}
  }`);
  web(`class WebViewClient {
    public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){return false;}
    public boolean shouldOverrideUrlLoading(WebView v,String url){return false;}
    public void onPageStarted(WebView v,String url,android.graphics.Bitmap b){}
    public void onPageFinished(WebView v,String url){}
    public void doUpdateVisitedHistory(WebView v,String url,boolean reload){}
    public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return null;}
  }`);
  web(`class WebView {
    public static boolean finishLoad=true;
    public WebViewClient client;
    public WebChromeClient chrome;
    public android.view.ViewGroup parent;
    public boolean destroyed,storage,blocked,js;
    public List<String> scripts=new ArrayList<>();
    public Object bridge;
    public String url;
    public String capture, marker;
    public boolean gesture=true;
    public List<String> states=new ArrayList<>();
    public WebView(android.app.Activity a){}
    public WebView getSettings(){return this;}
    public void setJavaScriptEnabled(boolean b){js=b;} public void setDomStorageEnabled(boolean b){storage=b;}
    public void setGeolocationEnabled(boolean b){assert !b;}
    public void setAllowFileAccess(boolean b){assert !b;} public void setAllowContentAccess(boolean b){assert !b;}
    public void setBlockNetworkLoads(boolean b){assert b;blocked=b;}
    public void setWebViewClient(WebViewClient c){client=c;} public void setWebChromeClient(WebChromeClient c){chrome=c;}
    public void addJavascriptInterface(Object b,String name){assert name.equals("Voost");bridge=b;}
    public void loadUrl(String s){
      url=s;client.onPageStarted(this,s,null);
      if(finishLoad)client.onPageFinished(this,s);
    }
    public String getUrl(){assert !destroyed;return url;}
    public android.view.ViewGroup getParent(){return parent;}
    public void destroy(){assert parent==null && !destroyed;destroyed=true;}
    public void evaluateJavascript(String script,ValueCallback<String> result) {
      assert !destroyed;
      scripts.add(script);
      assert result==null;
      if(script.contains("Voost.fixInput(")){
        int start=script.indexOf("Voost.fixInput('")+"Voost.fixInput('".length();
        marker=script.substring(start,script.indexOf("'",start));
        capture=script.replace(marker,"test-document");
      } else if(script.startsWith("window.meshSosFix")){
        assert script.matches("window[.]meshSosFix[?][.][(][01],[0-9]+,'(preparing|ready|idle|expired|denied|unavailable)'[)]");
        states.add(script);
      } else if(script.startsWith("window.meshFix")){
        assert script.matches("window[.]meshFix[?][.][(][01],'(preparing|ready|idle|expired|denied|unavailable)'[)]");
        states.add(script);
      }
    }
  }`);

  local(`class RelayService {
    interface Observer {void relay(boolean enabled,int mask,int count,String state);void route(String state);}
    static int changes;
    static boolean enabled(MainActivity h){return false;} static void listen(Observer o){}
    static void detach(Observer o){} static void configure(MainActivity h,boolean b,String origin){changes++;}
  }`);
  local(`class NetworkRoute {
    interface Listener {void reply(int slot,String packet);void status(String state);}
    static int starts,open;
    static Listener listener;
    NetworkRoute(String origin,Listener l){listener=l;starts++;open++;}
    static boolean valid(String value){return true;} void close(){open--;}
    void send(int slot,String packet){throw new AssertionError();}
  }`);
  local(`class Central {
    static int starts, sends, confirms, open;
    static Radio.Events events;
    Central(MainActivity h,int role,Radio.Events listener){events=listener;}
    void start(){starts++;open++;} void close(){open--;} void requireDeskPath(int depth){}
    void confirmed(int slot,String packet){confirms++;} void send(int port,int slot,String packet){sends++;}
  }`);
  return sources;
};

module.exports.compile = t => {
  const dir = mkdtempSync(join(tmpdir(), "voost-fix-"));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const home = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
  const tool = name => existsSync(join(home, "bin", name)) ? join(home, "bin", name) : name;
  execFileSync(tool("javac"), ["--release", "8", "-encoding", "UTF-8", "-d", dir, ...module.exports(dir),
    ...["Frame", "Radio", "MainActivity", "PhoneFix"].map(file => join(__dirname, "../../android/src", file+".java")),
    join(__dirname, "PhoneFixTest.java")]);
  return (...args) => execFileSync(tool("java"),
    ["-ea", "-cp", dir, "ro.voost.mesh.PhoneFixTest", ...args], {encoding:"utf8", stdio:"pipe"});
};
