"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { before, after, test } = require("node:test");
const { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const service = join(__dirname, "../service");
let build;
before(() => {
  build = mkdtempSync(join(__dirname, ".guard-"));
  function stub(path, body) {
    const pkg = path.slice(0, path.lastIndexOf(".")), name = path.split(".").at(-1);
    writeFileSync(join(build, name + ".java"), "package android." + pkg + ";\npublic class " + name + " {\n" + body + "\n}\n");
  }
  stub("os.Build", `
    public static String MODEL = "V2", MANUFACTURER = "SUNMI";
    public static final class VERSION { public static int SDK_INT = 25; }`);
  stub("content.pm.ApplicationInfo", `
    public ApplicationInfo metaData = this;
    public boolean flag = true;
    public boolean getBoolean(String name, boolean other) {
      return name.equals("ro.voost.chain.dedicatedT1") ? flag : other;
    }`);
  stub("content.pm.PackageManager", `
    public static final int GET_META_DATA = 128;
    public static class NameNotFoundException extends Exception {}
    public final ApplicationInfo info = new ApplicationInfo();
    public ApplicationInfo getApplicationInfo(String pkg, int flags) throws NameNotFoundException {
      if (!pkg.equals("ro.voost.chain") || flags != GET_META_DATA) throw new NameNotFoundException();
      return info;
    }`);
  stub("provider.Settings", `
    public static class Global {
      public static final String AIRPLANE_MODE_ON="airplane";
      public static int flight = 1;
      public static int getInt(Object resolver, String key, int fallback) {
        return key.equals(AIRPLANE_MODE_ON) ? flight : fallback;
      }
    }`);
  stub("bluetooth.BluetoothManager", `
    private final BluetoothAdapter adapter = new BluetoothAdapter();
    public BluetoothAdapter getAdapter() { return adapter; }`);
  stub("bluetooth.BluetoothAdapter", `
    public static final int STATE_ON = 12, STATE_OFF = 10, STATE_TURNING_OFF = 13, STATE_TURNING_ON = 11;
    public int state = STATE_ON, stops, starts, mode;
    public Runnable onRead;
    public int getState() {
      if (onRead != null) onRead.run();
      if (mode == 3 && stops > 0) throw new IllegalStateException();
      return state;
    }
    public boolean disable() {
      if (state != STATE_ON || ++stops != 1) throw new AssertionError("A doua oprire");
      if (mode == 1) return false;
      if (mode == 2) throw new SecurityException();
      state = STATE_TURNING_OFF;
      return true;
    }
    public boolean enable() {
      if (state != STATE_OFF) throw new AssertionError("Pornire înainte de OFF");
      ++starts;
      if (mode == 4 || mode == 5 && starts < 3) return false;
      state = STATE_TURNING_ON;
      return true;
    }`);
  const context = readFileSync(join(service,"android/content/Context.java"),"utf8")
    .replace("public class Context {", `public class Context {
      public final android.bluetooth.BluetoothManager bt = new android.bluetooth.BluetoothManager();
      private final android.content.pm.PackageManager pm = new android.content.pm.PackageManager();
      public Context getApplicationContext() { return this; }
      public Object getContentResolver() { return this; }
      public String getPackageName() { return "ro.voost.chain"; }
      public android.content.pm.PackageManager getPackageManager() { return pm; }`)
    .replace("throw new AssertionError(type);", `if(type == android.bluetooth.BluetoothManager.class) return type.cast(bt);
      throw new AssertionError(type);`);
  writeFileSync(join(build,"Context.java"),context);
  // One queue per Handler, so stopping the service must not delete the
  // separate request to restore ON after Android has already accepted OFF.
  stub("os.Handler", `
    private static final java.util.List<Handler> all = new java.util.ArrayList<>();
    private final java.util.TreeMap<Long,java.util.Queue<Runnable>> jobs = new java.util.TreeMap<>();
    public Handler(Looper looper) { all.add(this); }
    public boolean post(Runnable action) { return postDelayed(action, 0); }
    public boolean postDelayed(Runnable action, long ms) {
      return jobs.computeIfAbsent(SystemClock.elapsedRealtime()+ms,t -> new java.util.ArrayDeque<>()).offer(action);
    }
    public void removeCallbacksAndMessages(Object token) { jobs.clear(); }
    public static void drain() {
      for (Handler h : new java.util.ArrayList<>(all))
        while (!h.jobs.isEmpty() && h.jobs.firstKey() <= SystemClock.elapsedRealtime()) {
          java.util.Queue<Runnable> q=h.jobs.firstEntry().getValue();
          Runnable a=q.remove();
          if (q.isEmpty()) h.jobs.pollFirstEntry();
          a.run();
        }
    }`);
  const files = readdirSync(service,{recursive:true}).filter(x => /^(?:android|doubles)\/.*\.java$/.test(x)
    && !/(?:Build|Context|Handler)\.java$/.test(x)).map(x => join(service,x));
  execFileSync("javac", ["--release","8","-encoding","UTF-8","-d",build,
    ...readdirSync(build).map(x => join(build,x)), ...files, "Guard.java",
    "../../src/ChainService.java","../../src/T1Recovery.java",
    "../../../android/src/Frame.java","../../../android/src/Radio.java"], {cwd:__dirname,stdio:"inherit"});
});
after(() => { if (build) rmSync(build,{recursive:true,force:true}); });

const cases = {
  discovery:"anunț după 50 s de liniște de la prima înregistrare și apoi la 30 s, fără rearmare",
  discoveryNormal:"pachetul fără marcaj T1 păstrează comportamentul anterior",
  discoveryLabel:"fără intervenție la altă etichetă în pachetul T1",
  discoveryBusy:"citirea incertă sau o notificare în zbor anulează seria",
  discoveryLate:"pauza între două verificări anulează seria",
  discoveryTraffic:"traficul pe altă ramură amână anunțul",
  discoveryRace:"un fragment pe firul BLE înainte de reînnoire protejează legătura",
  healthy:"25 min de verificări corecte",
  normal:"doar pachetul T1 are permisiunea specială",
  scope:"alte etichete și roluri, altă marcă, alt SDK",
  absent:"Mac absent sau fără verificări periodice",
  unarmed:"fără acord în această sesiune",
  once:"o singură revenire după trei verificări, apoi 25 min fără repetare",
  fast:"revenire completă între două sondări GATT cu eliminarea serverului vechi",
  unchanged:"Android acceptă cererea fără tranziție observabilă, refacere GATT fără altă oprire",
  revoked:"renunțare chiar înainte de ultima verificare",
  gap:"pauza firului principal nu simulează verificări succesive",
  idle:"listă Android incertă sau fragment în zbor",
  fragment:"fragment la intrarea în ultima verificare",
  race:"trafic imediat după programare, înainte de execuție",
  activity:"o alertă activă amână intervenția",
  desk:"un răspuns al Mac-ului imediat înainte de oprire",
  disconnected:"plecare normală a Mac-ului",
  external:"oprirea manuală a Bluetooth rămâne respectată",
  stop:"oprirea releului anulează controlul",
  delayed:"verificare veche reținută în coada principală",
  interrupted:"recrearea serviciului după acceptarea OFF",
  noFlight:"ieșire din modul avion",
  denied:"Android refuză oprirea",
  error:"eroare Android înainte de oprire",
  dead:"controler indisponibil la revenire",
  refuses:"pornirea este refuzată în mod repetat",
  slow:"pornirea este acceptată abia la a treia cerere",
  inside:"fragment în timpul citirii stării Android înainte de dezactivare",
  notOn:"radio deja oprit la ultima verificare"
};
for (const [mode,title] of Object.entries(cases)) test(title,() => {
  const out=execFileSync("java",["-ea","-cp",build,"ro.voost.mesh.Guard",mode],{encoding:"utf8",timeout:10000});
  assert.ok(out.includes("PASS "+mode));
  assert.equal((out.match(/log app status desk_cycle/g)||[]).length,Number(
    ["once","fast","unchanged","interrupted","dead","refuses","slow"].includes(mode)));
  assert.equal((out.match(/log app status desk_failed/g)||[]).length,Number(
    ["unchanged","noFlight","denied","error","dead","refuses","inside","notOn"].includes(mode)));
  assert.doesNotMatch(out,/log in (?:receive|return|reply|send)|light /);
});
