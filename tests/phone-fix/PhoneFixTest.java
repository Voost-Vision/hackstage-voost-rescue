package ro.voost.mesh;

import android.app.AlertDialog;
import android.content.BroadcastReceiver;
import android.content.Intent;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager.Pending;
import android.location.LocationRequest;
import android.os.Build;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.SystemClock;
import android.webkit.JsResult;
import android.webkit.WebView;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

public final class PhoneFixTest {
    private final MainActivity host = new MainActivity();
    private WebView page;
    private final int slot;

    PhoneFixTest(int role) {
        host.onCreate(null);
        host.onStart();
        host.onResume();
        page = host.contentView;
        slot = role == 1 ? 1 : 0;
        call("configure", role);
    }

    private Object call(String name, Object... args) {
        return call(page, name, args);
    }

    private static Object call(WebView page, String name, Object... args) {
        for (Method method : page.bridge.getClass().getDeclaredMethods()) {
            if (!method.getName().equals(name)) continue;
            try {
                method.setAccessible(true);
                return method.invoke(page.bridge, args);
            } catch (ReflectiveOperationException error) { throw new AssertionError(error); }
        }
        throw new AssertionError(name);
    }

    private void state(String value) {
        assert page.states.get(page.states.size()-1).equals("window.meshFix?.(" + slot + ",'" + value + "')");
    }

    // The test runner knows this single invented position. Even the JVM's
    // private test pipe carries only its fixture number, age and accuracy.
    private static void fixture(String data) {
        String marker = "\"lat\":10.0,\"lon\":-20.0,";
        assert data.contains(marker);
        String masked = data.replace(marker, "\"fixture\":1,");
        assert !masked.contains("\"lat\"") && !masked.contains("\"lon\"");
        System.out.print(masked);
    }

    private void input(String action) { call("fixInput", page.marker, action); }
    private void prepare() {
        if (page.gesture) input("manual");
        call("prepareFix", slot);
    }
    private String take() { return (String) call("takeFix", slot); }
    private void answer(String... grants) {
        host.grants.addAll(Arrays.asList(grants));
        String[] permissions = host.asked.toArray(new String[0]);
        int[] results = Arrays.stream(permissions).mapToInt(host::checkSelfPermission).toArray();
        host.onRequestPermissionsResult(host.request, permissions, results);
    }

    private void empty() {
        assert take().isEmpty();
        assert host.gps.listeners.isEmpty();
        for (Pending p : host.gps.history) assert p.signal.isCanceled();
        assert HandlerThread.running == 0;
    }

    private static void gate() {
        for (int role : new int[]{-1, 2, 3, 4}) {
            PhoneFixTest t = new PhoneFixTest(role);
            t.prepare();
            assert t.host.request != PhoneFix.REQUEST && t.host.gps.accesses == 0;
            t.empty();
        }
        PhoneFixTest t = new PhoneFixTest(0);
        assert t.host.request == -1 && t.host.gps.accesses == 0;
        for (String name : new String[]{"trial-log.js", "sos-fix.js", "outside.js"}) {
            String type = t.page.client.shouldInterceptRequest(t.page, () -> "https://mesh.invalid/"+name).mime;
            assert type.equals(name.equals("outside.js") ? "text/plain" : "application/javascript");
        }
        assert t.page.client.shouldOverrideUrlLoading(t.page, "https://else.invalid/index.html");
        t.call("prepareFix", 1);
        t.page.gesture = false;
        t.prepare();
        t.state("unavailable");
        t.page.gesture = true;
        Build.VERSION.SDK_INT = 30;
        t.prepare();
        Build.VERSION.SDK_INT = 31;
        t.call("setRoute", "https://desk.invalid");
        t.prepare();
        t.call("setRoute", "");
        t.page.loadUrl("https://else.invalid/index.html");
        t.prepare();
        assert t.host.request == -1 && t.host.gps.accesses == 0;
        t.empty();
    }

    private static void dialog() {
        PhoneFixTest t = new PhoneFixTest(1);
        t.prepare();
        t.state("preparing");
        assert t.host.request == PhoneFix.REQUEST && t.host.asked.equals(Arrays.asList("coarse", "fine"));
        t.host.onPause();
        t.answer();
        assert t.host.gps.accesses == 0;
        t.host.onResume();
        t.state("denied");
        t.empty();

        t.prepare();
        t.host.onPause();
        t.host.onStop();
        t.host.gps.failures.put("request.gps", new SecurityException());
        Location approx = new Location();
        approx.accuracy = 2200;
        t.host.gps.cache.put("fused", approx);
        SystemClock.advance(4000);
        t.answer("coarse");
        assert t.host.gps.accesses == 0;
        t.host.onStart();
        assert t.host.gps.accesses == 0;
        t.host.onResume();
        t.state("ready");
        assert t.host.gps.listeners.containsKey("passive");
        assert t.host.gps.listeners.containsKey("fused") && t.host.gps.duration == 116_000;
        assert t.host.gps.singles.get("fused").request.quality == LocationRequest.QUALITY_BALANCED_POWER_ACCURACY;
        assert t.take().equals("{\"lat\":10.0,\"lon\":-20.0,\"accuracy\":2200.0,\"ageMs\":4000}");
        t.state("idle");
        t.empty();

        PhoneFixTest after = new PhoneFixTest(0);
        after.prepare();
        after.host.onPause();
        after.host.onResume();
        assert after.host.gps.accesses == 0;
        after.answer("coarse", "fine");
        assert after.host.gps.listeners.containsKey("gps");
        after.host.onPause();
        after.empty();
        after.host.onResume();
        after.empty();
    }

    private static void fused() {
        PhoneFixTest a = new PhoneFixTest(0);
        a.host.grants.add("coarse");
        a.prepare();
        a.state("preparing");
        assert a.host.gps.listeners.keySet().containsAll(Arrays.asList("gps", "passive", "fused"));
        LocationListener fused = a.host.gps.listeners.get("fused");
        fused.onLocationChanged(new Location()); // GPS has not delivered anything.
        a.state("ready");
        SystemClock.advance(30_000);
        String point = a.take();
        assert point.equals("{\"lat\":10.0,\"lon\":-20.0,\"accuracy\":25.0,\"ageMs\":30000}");
        a.empty();

        PhoneFixTest b = new PhoneFixTest(1);
        b.host.grants.add("fine");
        b.host.gps.failures.put("request.fused", new SecurityException());
        b.prepare();
        b.state("preparing");
        assert b.host.gps.listeners.containsKey("gps") && b.host.gps.listeners.containsKey("passive");
        String missing = b.take();
        assert missing.isEmpty();
        b.empty();
        // Pass both synthetic bridge results to the in-memory Mesh exchange.
        fixture("[" + point + "," + (missing.isEmpty() ? "null" : missing) + "]");

        a.prepare();
        fused.onLocationChanged(new Location());
        a.state("preparing");
        a.host.gps.listeners.get("fused").onLocationChanged(new Location());
        SystemClock.now += 30_000_000_001L;
        a.empty();
        a.prepare();
        a.host.gps.listeners.get("fused").onLocationChanged(new Location());
        a.host.onPause();
        assert a.host.gps.listeners.isEmpty();
        a.host.onResume();
        a.empty();
        a.prepare();
        a.host.gps.listeners.get("fused").onLocationChanged(new Location());
        a.call("cancelFix");
        assert a.host.gps.listeners.isEmpty();
        a.empty();
    }

    private static void providerFailures() {
        for (String failure : new String[]{"disabled", "enabled", "request", "cache"}) {
            PhoneFixTest t = new PhoneFixTest(0);
            t.host.grants.add("fine");
            if (failure.equals("disabled")) t.host.gps.disabled.add("fused");
            else t.host.gps.failures.put(failure + ".fused", new IllegalStateException());
            t.host.gps.cache.put("network", new Location());
            t.prepare();
            t.state("ready");
            assert t.host.gps.listeners.containsKey("passive");
            Location gps = new Location();
            gps.accuracy = 3;
            t.host.gps.listeners.get("gps").onLocationChanged(gps);
            assert t.take().contains("\"accuracy\":3.0");
            t.empty();
        }
        PhoneFixTest t = new PhoneFixTest(1);
        t.host.grants.add("coarse");
        t.host.gps.failures.put("enabled.gps", new IllegalArgumentException());
        t.host.gps.failures.put("cache.gps", new IllegalStateException());
        t.host.gps.disabled.add("passive");
        t.prepare();
        t.state("preparing");
        t.host.gps.listeners.get("fused").onLocationChanged(new Location());
        assert !t.take().isEmpty();
        t.empty();
    }

    private static void samples() {
        PhoneFixTest t = new PhoneFixTest(0);
        t.host.grants.add("fine");
        t.prepare();
        LocationListener gps = t.host.gps.listeners.get("gps");
        Location bad = new Location();
        bad.mock = true; gps.onLocationChanged(bad);
        bad.mock = false; bad.measured = false; gps.onLocationChanged(bad);
        bad.measured = true;
        for (float a : new float[]{0,-1,Float.NaN,Float.POSITIVE_INFINITY}) {
            bad.accuracy = a; gps.onLocationChanged(bad);
        }
        bad.accuracy = 1;
        for (double n : new double[]{-181,181,Double.NaN,Double.POSITIVE_INFINITY}) {
            bad.lon = n; gps.onLocationChanged(bad);
        }
        bad.lon = 0;
        for (double n : new double[]{-91,91,Double.NaN}) {
            bad.lat = n; gps.onLocationChanged(bad);
        }
        bad.lat = 0;
        for (long time : new long[]{0,SystemClock.now+1,SystemClock.now-30_000_000_001L}) {
            bad.time = time; gps.onLocationChanged(bad);
        }
        t.state("preparing");
        t.empty();

        Location precise = new Location();
        precise.time -= 29_000_000_000L;
        precise.accuracy = 5;
        t.host.gps.cache.put("gps", precise);
        t.prepare();
        t.host.gps.listeners.get("passive").onLocationChanged(new Location());
        t.state("ready");
        SystemClock.advance(1000);
        assert t.take().equals("{\"lat\":10.0,\"lon\":-20.0,\"accuracy\":5.0,\"ageMs\":30000}");
        t.empty();

        t.prepare();
        LocationListener active = t.host.gps.listeners.get("gps");
        active.onLocationChanged(new Location());
        SystemClock.advance(1);
        Location recent = new Location();
        recent.lon = 35;
        active.onLocationChanged(recent);
        SystemClock.advance(5);
        assert t.take().equals("{\"lat\":10.0,\"lon\":35.0,\"accuracy\":25.0,\"ageMs\":5}");

        t.prepare();
        t.state("preparing");
        t.host.gps.listeners.get("gps").onLocationChanged(new Location());
        SystemClock.now += 30_000_000_001L; // Expired before the UI timer has run.
        t.empty();
        t.prepare();
        t.host.gps.listeners.get("gps").onLocationChanged(new Location());
        SystemClock.advance(30_001);
        t.state("preparing");
        t.empty();
        t.prepare();
        SystemClock.advance(120_000);
        t.state("expired");
        assert t.host.gps.listeners.isEmpty();
        t.empty();
    }

    private static void cancel() {
        PhoneFixTest t = new PhoneFixTest(1);
        t.host.grants.add("coarse");
        t.host.gps.enabled = false;
        t.prepare();
        t.state("unavailable");
        t.empty();
        t.host.gps.enabled = true;
        t.prepare();
        LocationListener old = t.host.gps.listeners.get("gps");
        old.onLocationChanged(new Location());
        t.host.onPause();
        t.state("idle");
        t.empty();
        t.host.onResume();
        t.prepare();
        old.onLocationChanged(new Location());
        t.empty();

        t.host.gps.cache.put("gps", new Location());
        t.prepare();
        t.host.gps.enabled = false;
        t.host.gps.listeners.get("gps").onProviderDisabled("gps");
        t.state("unavailable");
        t.empty();
        t.host.gps.enabled = true;
        t.prepare();
        t.host.grants.clear();
        t.empty();
        t.host.grants.add("fine");
        t.prepare();
        assert t.call("takeFix", 0).equals("");
        t.empty();

        t.prepare();
        t.host.defer = true;  // WebView bridge can consume before UI teardown runs.
        int reads = t.host.gps.accesses;
        assert !t.take().isEmpty() && t.take().isEmpty();
        assert t.host.gps.accesses == reads;
        t.host.drain();
        t.empty();
        t.host.defer = true;
        t.prepare();
        t.call("cancelFix");
        t.host.drain();
        assert t.host.gps.accesses == reads;
        t.prepare();
        t.call("cancelFix");
        t.empty();
        t.prepare();
        t.call("setRoute", "https://desk.invalid");
        t.empty();
        t.call("setRoute", "");
        t.prepare();
        t.call("configure", 0);
        t.empty();
        t.call("configure", 1);
        t.prepare();
        t.page.client.doUpdateVisitedHistory(t.page, "https://mesh.invalid/index.html#other", false);
        t.empty();
        t.page.loadUrl("https://mesh.invalid/index.html");
        t.prepare();
        t.host.onDestroy();
        t.empty();
    }

    private static void radio() {
        PhoneFixTest t = new PhoneFixTest(0);
        t.prepare();
        t.host.onPause();
        assert t.take().isEmpty();
        t.call("setActive", 0, true, System.currentTimeMillis() + 120000d);
        assert t.host.request == PhoneFix.REQUEST;
        t.answer("fine", "coarse");
        t.host.onResume();
        assert t.host.request == 10 && t.host.asked.equals(Arrays.asList("connect", "scan"));
        t.answer("connect", "scan");
        assert Central.starts == 1;
        t.prepare();
        assert t.host.gps.accesses == 0;
        t.empty();
        t.host.onPause();
        t.host.onStop();
        t.host.onStart();
        t.host.onResume();
        assert Central.starts == 2 && t.host.gps.accesses == 0;

        PhoneFixTest ready = new PhoneFixTest(1);
        ready.host.grants.addAll(Arrays.asList("connect", "scan"));
        ready.prepare();
        ready.call("setActive", 1, true, System.currentTimeMillis() + 120000d);
        assert Central.starts == 3 && ready.host.request == PhoneFix.REQUEST;
        ready.answer("fine", "coarse");
        assert ready.host.gps.accesses == 0;
        ready.empty();
    }

    private static PhoneFixTest precise() {
        PhoneFixTest t = new PhoneFixTest(0);
        t.host.grants.add("fine");
        return t;
    }

    private static void minimumInterval() {
        for (String provider : new String[]{"fused", "gps", "passive"}) {
            PhoneFixTest t = precise();
            t.prepare();
            LocationRequest request = t.host.gps.requests.get(provider);
            assert request.min == 0;
            if (!provider.equals("passive")) assert request.interval == 500;
            SystemClock.advance(1800);
            Location rejected = new Location();
            rejected.mock = true;
            t.host.gps.emit(provider, rejected);
            SystemClock.advance(100);
            t.host.gps.emit(provider, new Location());
            SystemClock.advance(100);
            assert t.take().contains("\"ageMs\":100") : provider + " lost the second sample";
            t.empty();
        }
    }

    private static void busyUi() {
        PhoneFixTest a = precise();
        a.prepare();
        SystemClock.advance(1999);
        a.host.defer = true; // Main executor will run only after the WebView bridge returns.
        a.host.gps.emit("fused", new Location());
        SystemClock.advance(1);
        int reads = a.host.gps.accesses;
        String point = a.take();
        assert point.contains("\"ageMs\":1") : "point already delivered by Android was queued behind SOS";
        assert a.host.gps.accesses == reads;
        a.host.drain();
        a.state("idle");
        a.empty();

        PhoneFixTest b = new PhoneFixTest(1);
        b.prepare();
        b.answer();
        b.state("denied");
        assert b.host.gps.accesses == 0;
        String denied = b.take();
        assert denied.isEmpty();
        b.empty();
        fixture("[" + point + "," + (denied.isEmpty() ? "null" : denied) + "]");
    }

    private static void lateCache() {
        for (String provider : new String[]{"fused", "gps", "passive", "network"}) {
            PhoneFixTest t = precise();
            if (provider.equals("gps")) {
                Location old = new Location();
                old.time -= 28_500_000_000L; // Expires between the two scheduled reads.
                t.host.gps.cache.put("gps", old);
            }
            if (provider.equals("network"))
                t.host.gps.disabled.addAll(Arrays.asList("gps", "fused", "passive"));
            t.prepare();
            if (provider.equals("fused")) t.host.defer = true; // UI busy through both reads.
            SystemClock.advance(1700);
            t.host.gps.cache.put(provider, new Location()); // No notification.
            SystemClock.advance(300);
            int reads = t.host.gps.accesses;
            assert t.take().contains("\"ageMs\":300") : provider + " cache filled during SOS";
            assert t.host.gps.accesses == reads;
            SystemClock.advance(3000);
            assert t.host.gps.accesses == reads;
            t.host.drain();
            t.empty();
        }
    }

    private static void expiringPoint() {
        PhoneFixTest t = precise();
        Location old = new Location();
        old.time -= 27_500_000_000L;
        t.host.gps.cache.put("gps", old);
        t.prepare();
        t.state("ready");
        SystemClock.advance(501);
        t.state("preparing");
        SystemClock.advance(1999);
        assert t.take().contains("\"ageMs\":30000");
        t.prepare();
        t.state("preparing");
        SystemClock.now++;
        t.empty();

        // A more precise nearly expired point must not hide a usable fallback.
        Location precise = new Location();
        precise.time -= 29_000_000_000L;
        precise.accuracy = 2;
        t.host.gps.cache.put("gps", precise);
        t.host.gps.cache.put("fused", new Location());
        t.prepare();
        t.state("ready");
        SystemClock.advance(2000);
        t.state("ready");
        assert t.take().contains("\"ageMs\":2000");
    }

    private static void expiringWindow() {
        PhoneFixTest t = precise();
        t.prepare();
        SystemClock.advance(117_999);
        t.host.gps.emit("fused", new Location());
        t.state("ready");
        SystemClock.advance(1);
        t.state("preparing");
        SystemClock.advance(2000);
        t.state("expired");
        t.empty();
        t.prepare();
        t.host.gps.emit("gps", new Location());
        SystemClock.now += 120_000_000_000L; // Handler is late.
        t.empty();
    }

    private static void single() {
        for (String provider : new String[]{"fused", "gps"}) {
            PhoneFixTest t = precise();
            t.host.gps.failures.put("request."+provider, new SecurityException());
            String other = provider.equals("gps") ? "fused" : "gps";
            t.host.gps.failures.put("current."+other, new IllegalStateException());
            t.prepare();
            Pending pending = t.host.gps.singles.get(provider);
            assert pending != null : "no immediate " + provider + " request";
            assert pending.request.quality == LocationRequest.QUALITY_HIGH_ACCURACY;
            assert pending.request.duration == 2000;
            assert t.host.gps.listeners.containsKey(other);
            SystemClock.advance(40);
            pending.deliver(new Location());
            t.state("ready");
            assert t.take().contains("\"ageMs\":0");
            t.empty();
        }
    }

    private static void secondAttempt() {
        PhoneFixTest t = precise();
        t.prepare();
        LocationListener previous = t.host.gps.listeners.get("gps");
        Pending old = t.host.gps.singles.get("fused");
        t.host.gps.emit("gps", new Location());
        t.host.onPause();
        assert old.signal.isCanceled();
        int reads = t.host.gps.accesses;
        t.host.onStop();
        t.host.onStart();
        t.host.onResume();
        SystemClock.advance(2000);
        assert t.host.gps.accesses == reads;
        t.empty();
        t.prepare();
        previous.onLocationChanged(new Location());
        old.deliver(new Location());
        t.host.gps.singles.get("gps").deliver(null);
        t.state("preparing");
        t.host.gps.singles.get("fused").deliver(new Location());
        t.state("ready");
        t.call("cancelFix");
        t.empty();
        t.prepare();
        t.host.gps.emit("gps", new Location());
        t.host.grants.clear();
        t.empty();
    }

    private static void consent() {
        PhoneFixTest t = new PhoneFixTest(1);
        t.prepare();
        t.host.onPause();
        SystemClock.advance(120_000);
        t.answer("coarse");
        t.host.onResume();
        assert t.host.gps.accesses == 0;
        t.empty();

        t.host.grants.clear();
        t.prepare();
        t.host.onPause();
        SystemClock.advance(119_500);
        t.answer("coarse");
        assert t.host.gps.accesses == 0;
        t.host.onResume();
        Pending pending = t.host.gps.singles.get("fused");
        assert pending.request.duration == 500 && t.host.gps.duration == 500;
        pending.deliver(new Location());
        t.state("preparing"); // Another hold cannot fit. A hold already underway can finish.
        SystemClock.advance(499);
        assert t.take().contains("\"ageMs\":499");
        t.empty();

        t.prepare();
        Pending late = t.host.gps.singles.get("gps");
        LocationListener previous = t.host.gps.listeners.get("fused");
        t.host.defer = true;
        int reads = t.host.gps.accesses;
        assert t.take().isEmpty(); // SOS without a point is final.
        late.deliver(new Location());
        previous.onLocationChanged(new Location());
        SystemClock.advance(2000);
        t.host.drain();
        t.state("idle");
        t.empty();
        SystemClock.advance(120_000);
        assert t.host.gps.accesses == reads;
        t.empty();
    }

    private int token;

    private void begin(String action) {
        input(action);
        call("beginSosFix", slot, ++token);
    }

    private String send() { return (String) call("takeSosFix", slot, token); }
    private String late() { return (String) call("takeLateFix", slot, token); }
    private boolean active() { return (boolean) call("isSosFixActive", slot, token); }
    private void sendLate() { call("sendLateFix", slot, token, "late"); }
    private void radioOn(int ms) { call("setActive", slot, true, System.currentTimeMillis() + (double) ms); }
    private long radioDeadline() {
        try {
            Field field = MainActivity.class.getDeclaredField("activeUntil");
            field.setAccessible(true);
            return field.getLong(host);
        } catch (ReflectiveOperationException error) { throw new AssertionError(error); }
    }
    private void follow() {
        radioOn(120_000);
        call("followSosFix", slot, token);
    }

    private void sosState(String state) {
        assert page.states.get(page.states.size()-1).equals(
                "window.meshSosFix?.(" + slot + "," + token + ",'" + state + "')") : page.states;
    }

    private static PhoneFixTest participant(int slot) {
        PhoneFixTest t = new PhoneFixTest(slot);
        t.host.grants.addAll(Arrays.asList("connect", "scan"));
        return t;
    }

    private static PhoneFixTest isolated(int slot, String provider) {
        PhoneFixTest t = participant(slot);
        t.host.grants.add(slot == 0 ? "fine" : "coarse");
        t.host.gps.disabled.addAll(Arrays.asList("gps", "passive", "fused", "network"));
        t.host.gps.disabled.remove(provider);
        return t;
    }

    private static void networkHold() {
        PhoneFixTest t = isolated(0, "network");
        t.host.gps.failures.put("current.network", new IllegalArgumentException());
        t.begin("hold");
        SystemClock.advance(1999);
        t.host.defer = true;
        if (t.host.gps.listeners.containsKey("network")) t.host.gps.emit("network", new Location());
        SystemClock.advance(1);
        int reads = t.host.gps.accesses;
        String point = t.send();
        assert point.contains("\"ageMs\":1") : "network: actualizare pierdută la 1999 ms";
        assert t.host.gps.accesses == reads;
        t.host.drain();
        t.follow();
        assert !t.active() && t.late().isEmpty();
        t.empty();
        fixture("[" + point + ",null]");
    }

    private void sendWithoutPoint() {
        begin("hold");
        SystemClock.advance(2000);
        int reads = host.gps.accesses;
        assert send().isEmpty() && host.gps.accesses == reads;
        follow();
    }

    private static String recoveredPoint(int slot, String scenario) {
        boolean network = scenario.equals("networkSingle");
        String provider = network ? "network" : "gps";
        PhoneFixTest t = isolated(slot, provider);
        if (scenario.equals("restored")) t.host.gps.disabled.add(provider);
        else t.host.gps.failures.put("request."+provider, new IllegalStateException());
        if (scenario.equals("failed")) {
            t.host.gps.failures.put("current."+provider, new IllegalStateException());
            for (String name : t.host.gps.disabled)
                t.host.gps.failures.put("cache."+name, new IllegalStateException());
            t.host.gps.failures.put("cache."+provider, new IllegalStateException());
        }
        t.sendWithoutPoint();
        Pending pending = t.host.gps.singles.get(provider);
        switch (scenario) {
            case "restored":
            case "failed":
                SystemClock.advance(500);
                t.host.gps.disabled.remove(provider);
                t.host.gps.failures.clear();
                SystemClock.advance(1500);
                if (t.host.gps.listeners.containsKey(provider)) t.host.gps.emit(provider, new Location());
                break;
            case "singleRetry":
                assert pending != null;
                pending.respond(slot == 0 ? null : new Location()); // At SOS, never strictly after.
                SystemClock.advance(2000);
                assert t.late().isEmpty();
                Pending retry = t.host.gps.singles.get(provider);
                if (retry != pending) retry.respond(new Location());
                break;
            default:
                SystemClock.advance(network ? 40 : 7500);
                if (pending != null) {
                    assert pending.request.quality == (slot == 0 ? LocationRequest.QUALITY_HIGH_ACCURACY
                            : LocationRequest.QUALITY_BALANCED_POWER_ACCURACY);
                    pending.respond(new Location());
                }
        }
        String point = t.late();
        assert point.contains("\"ageMs\":0") : scenario + ": punct ulterior pierdut";
        t.sosState("ready");
        assert t.late().isEmpty() && t.active();
        t.call("cancelFix");
        t.empty();
        return point;
    }

    private static void worker() {
        PhoneFixTest t = isolated(0, "network");
        Looper.deferWorker = true;
        t.begin("confirm");
        assert t.send().isEmpty();
        t.follow();
        t.call("send", 0, 0, "base");
        assert Central.sends == 1 && t.host.gps.accesses == 0 : "furnizor apelat în firul interfeței";
        t.call("cancelFix");
        Looper.deferWorker = false;
        SystemClock.advance(30_001);
        assert t.host.gps.accesses == 0;
        t.empty();
    }

    private static void pendingStart() {
        PhoneFixTest t = isolated(1, "network");
        Looper.deferWorker = true;
        t.begin("confirm");
        assert t.send().isEmpty();
        t.follow();
        assert t.host.gps.accesses == 0;
        Looper.deferWorker = false;
        SystemClock.advance(0);
        assert t.host.gps.attempts.get("current.network") == 1 : "pornire dublă la confirmarea accesibilă";
        assert t.host.gps.attempts.get("request.network") == 1;
        t.call("cancelFix");
        t.empty();
    }

    private static void pendingFollow() {
        PhoneFixTest t = isolated(1, "network");
        Looper.deferWorker = true;
        t.begin("confirm");
        assert t.send().isEmpty();
        Looper.deferWorker = false;
        SystemClock.advance(400);
        assert t.host.gps.accesses == 0 : "cerere nouă înainte de activarea completării";
        t.follow();
        assert t.host.gps.singles.get("network").request.duration == 29_600;
        t.call("cancelFix");
        t.empty();
    }

    private static void changedPermission(boolean beforeFollow) {
        PhoneFixTest t = isolated(1, "network");
        t.begin("hold");
        Pending old = t.host.gps.singles.get("network");
        SystemClock.advance(2000);
        assert t.send().isEmpty();
        if (beforeFollow) t.host.grants.add("fine");
        t.follow();
        if (!beforeFollow) t.host.grants.add("fine");
        Pending current = t.host.gps.singles.get("network");
        SystemClock.advance(30);
        old.deliver(new Location());
        assert t.late().isEmpty();
        current.respond(new Location());
        t.sosState("ready");
        t.host.grants.remove("fine");
        assert t.late().isEmpty() && !t.active() : "punct disponibil după pierderea acordului precis";
        t.sosState("denied");
        t.empty();
    }

    private static void outage(boolean queued) {
        PhoneFixTest t = isolated(0, "network");
        t.sendWithoutPoint();
        SystemClock.advance(28_500);
        LocationListener previous = t.host.gps.listeners.get("network");
        Pending pending = t.host.gps.singles.get("network");
        t.host.gps.disabled.add("network");
        Looper.deferWorker = queued;
        previous.onProviderDisabled("network");
        previous.onLocationChanged(new Location());
        pending.deliver(new Location());
        assert t.late().isEmpty() : "răspuns vechi în așteptarea opririi";
        Looper.deferWorker = false;
        SystemClock.advance(100);
        assert pending.signal.isCanceled();
        t.host.gps.disabled.clear();
        SystemClock.advance(1100);
        LocationListener current = t.host.gps.listeners.get("network");
        assert current != null && current != previous : "furnizorul a revenit în ultimele 1,4 s";
        previous.onLocationChanged(new Location());
        pending.deliver(new Location());
        previous.onProviderDisabled("network");
        assert t.late().isEmpty();
        SystemClock.advance(299);
        current.onLocationChanged(new Location());
        assert !t.late().isEmpty() && t.late().isEmpty();
        SystemClock.advance(1);
        assert t.active();
        SystemClock.advance(90_000);
        assert !t.active();
        t.empty();
    }

    private static void budget() {
        PhoneFixTest t = participant(0);
        t.host.gps.failures.put("request.network", new IllegalArgumentException());
        t.host.gps.failures.put("current.network", new IllegalStateException());
        t.begin("confirm");
        assert t.send().isEmpty();
        t.follow();
        t.answer("coarse");
        for (int i = 0; i < 30; i++) {
            t.host.gps.singles.get("gps").deliver(null);
            SystemClock.advance(1000);
        }
        t.sosState("expired");
        assert t.host.gps.mainAccesses == 0;
        assert t.host.gps.attempts.get("cache.gps") == 34;
        assert t.host.gps.attempts.get("current.fused") == 1;
        assert t.host.gps.attempts.get("request.fused") == 1;
        assert t.host.gps.attempts.get("request.gps") == 1;
        assert !t.host.gps.attempts.containsKey("current.passive");
        for (String op : new String[]{"current.gps", "current.network", "request.network"}) {
            int calls = t.host.gps.attempts.get(op);
            assert calls > 1 && calls <= 7 : op + " " + calls;
        }
        int reads = t.host.gps.accesses;
        t.host.gps.failures.clear();
        t.follow();
        SystemClock.advance(30_001);
        assert t.host.gps.accesses == reads;
        t.empty();
    }

    private static void retryLimits() {
        PhoneFixTest t = isolated(1, "gps");
        t.sendWithoutPoint();
        long until = t.radioDeadline();
        t.call("setActive", t.slot, true, (double) until - 90_000); // Taken before the point.
        assert t.radioDeadline() == until - 90_000;
        SystemClock.advance(29_999);
        LocationListener previous = t.host.gps.listeners.get("gps");
        Pending pending = t.host.gps.singles.get("gps");
        previous.onLocationChanged(new Location());
        t.sosState("ready");
        t.sendLate(); // A notification alone does not grant retries.
        assert Central.sends == 0;
        assert t.late().contains("\"ageMs\":0") && t.late().isEmpty();
        t.empty();
        Map<String, Integer> operations = new HashMap<>(t.host.gps.attempts);
        t.call("setActive", t.slot, true, (double) until); // The page sealed the frame.
        assert t.radioDeadline() == until && Central.starts == 1;
        t.sendLate();
        assert Central.sends == 1;
        SystemClock.advance(1);
        t.sendLate();
        assert Central.sends == 2 && t.active();
        previous.onLocationChanged(new Location());
        previous.onProviderDisabled("gps");
        pending.deliver(new Location());
        t.call("followSosFix", t.slot, t.token);
        t.call("sendLateFix", 0, t.token, "wrong slot");
        t.call("sendLateFix", t.slot, t.token + 1, "wrong token");
        assert Central.sends == 2 && t.late().isEmpty();
        SystemClock.advance(89_999);
        t.call("setActive", t.slot, true, (double) until + 90_000);
        assert t.radioDeadline() == until : "BLE prelungit după termenul SOS";
        t.sendLate();
        assert Central.sends == 3 && t.active();
        t.host.defer = true;
        t.sendLate();
        SystemClock.now += 1_000_000L; // Queue and expiration callback both delayed.
        t.host.drain();
        t.sendLate();
        assert Central.sends == 3 && !t.active() && t.late().isEmpty();
        SystemClock.advance(0);
        t.sosState("expired");
        assert operations.equals(t.host.gps.attempts) && t.host.request == -1 && t.host.modeChange == null;
        t.empty();
    }

    private static void unreadLimits() {
        for (String phase : new String[]{"waiting", "queued", "ready"}) {
            PhoneFixTest t = isolated(0, "gps");
            t.sendWithoutPoint();
            SystemClock.advance(29_999);
            LocationListener listener = t.host.gps.listeners.get("gps");
            t.host.defer = phase.equals("queued");
            Location sample = new Location();
            if (!phase.equals("waiting")) listener.onLocationChanged(sample);
            if (phase.equals("ready")) t.sosState("ready");
            SystemClock.now += 1_000_000L;
            listener.onLocationChanged(sample);
            assert t.late().isEmpty() && !t.active() : phase;
            t.host.drain();
            SystemClock.advance(0);
            t.sosState("expired");
            t.radioOn(120_000);
            t.sendLate();
            assert !t.active() && Central.sends == 0;
            t.empty();
            t.host.onDestroy();
        }
    }

    private static void revokeAfterRead() {
        for (String end : new String[]{"coarse", "fine", "off", "cancel", "pause", "stop", "role",
                "route", "radio", "reload", "destroy"}) {
            PhoneFixTest t = participant(0);
            t.host.grants.add("coarse");
            if (!end.equals("coarse")) t.host.grants.add("fine");
            t.sendWithoutPoint();
            SystemClock.advance(1);
            t.host.gps.emit("gps", new Location());
            assert !t.late().isEmpty();
            SystemClock.advance(49_999);
            int sends = Central.sends;
            int reads = t.host.gps.accesses;
            t.host.defer = true;
            t.sendLate();
            assert t.host.tasks.size() == 1;
            switch (end) {
                case "fine": t.host.grants.remove("fine"); break;
                case "coarse": t.host.grants.remove("coarse"); break;
                case "off": t.host.gps.enabled = false; break;
                case "cancel": t.call("cancelFix"); break;
                case "pause": t.host.onPause(); t.host.onResume(); break;
                case "stop": t.host.onPause(); t.host.onStop(); t.host.onStart(); t.host.onResume(); break;
                case "role": t.call("configure", 1); break;
                case "route": t.call("setRoute", "https://desk.invalid"); break;
                case "radio": t.call("setActive", t.slot, false, 0d); break;
                case "reload": t.page.loadUrl(t.page.url); break;
                case "destroy": t.host.onDestroy(); break;
            }
            t.host.drain();
            if (end.equals("fine") || end.equals("coarse")) t.sosState("denied");
            if (end.equals("off")) t.sosState("unavailable");
            t.host.grants.addAll(Arrays.asList("coarse", "fine"));
            t.host.gps.enabled = true;
            if (end.equals("route")) t.call("setRoute", "");
            if (end.equals("role")) t.call("configure", 0);
            t.radioOn(120_000);
            t.sendLate();
            assert !t.active() && t.late().isEmpty() && Central.sends == sends : end;
            assert t.host.gps.accesses == reads && t.host.modeChange == null;
            if (!end.equals("destroy")) {
                t.call("send", 0, 0, "base");
                assert Central.sends == sends + 1 : end;
                t.host.onDestroy();
            }
            t.empty();
        }
    }

    private static void queuedSession() {
        PhoneFixTest t = isolated(0, "gps");
        t.sendWithoutPoint();
        SystemClock.advance(5);
        t.host.gps.emit("gps", new Location());
        assert !t.late().isEmpty();
        BroadcastReceiver previous = t.host.modeChange;
        t.host.defer = true;
        t.sendLate();
        t.host.defer = false;
        t.call("cancelFix");
        t.call("setActive", 0, false, 0d);
        t.token--; // Same bridge, slot and token. Only the native attempt differs.
        t.sendWithoutPoint();
        SystemClock.advance(5);
        t.host.gps.emit("gps", new Location());
        assert !t.late().isEmpty();
        previous.onReceive(t.host, new Intent(false));
        t.host.drain();
        assert t.active() && Central.sends == 0;
        t.sendLate();
        assert Central.sends == 1;
        t.host.onDestroy();
        t.empty();
    }

    private static void dialogAfterRead() {
        for (String end : new String[]{"resume", "permission", "off", "stop", "expired"}) {
            for (boolean resumeFirst : new boolean[]{true, false}) {
                PhoneFixTest t = isolated(0, "gps");
                t.host.grants.add("coarse");
                t.sendWithoutPoint();
                SystemClock.advance(1);
                t.host.gps.emit("gps", new Location());
                assert !t.late().isEmpty();
                int states = t.page.states.size();
                Map<String, Integer> operations = new HashMap<>(t.host.gps.attempts);
                SystemClock.advance(39_999);
                int sends = Central.sends;
                t.host.defer = true;
                t.sendLate();
                t.host.defer = false;
                t.host.grants.remove("scan");
                t.radioOn(120_000);
                assert t.host.request == 10;
                t.host.onPause();
                t.host.drain();
                t.sendLate();
                assert Central.sends == sends && !t.active();
                switch (end) {
                    case "permission": t.host.grants.remove("fine"); break;
                    case "off":
                        // The off event arrives after the switch was turned back on.
                        t.host.modeChange.onReceive(t.host, new Intent(false));
                        t.sosState("unavailable");
                        break;
                    case "stop": t.host.onStop(); t.host.onStart(); break;
                    case "expired": SystemClock.advance(80_000); break;
                }
                if (resumeFirst) t.host.onResume();
                else t.answer("scan");
                t.sendLate();
                assert Central.sends == sends;
                if (resumeFirst) t.answer("scan");
                else t.host.onResume();
                t.host.grants.add("fine");
                t.sendLate();
                if (end.equals("resume")) {
                    assert t.active() && Central.sends == sends + 1;
                    assert t.page.states.size() == states;
                } else {
                    assert !t.active() && Central.sends == sends : end;
                }
                assert t.late().isEmpty() && operations.equals(t.host.gps.attempts) && t.host.request == -1;
                t.host.onDestroy();
                assert t.host.modeChange == null;
                t.empty();
            }
        }
    }

    private static void revokeDuringRetry() {
        for (String end : new String[]{"permission", "off", "stop", "page", "role", "pause"}) {
            PhoneFixTest t = isolated(0, "network");
            t.host.grants.add("coarse");
            t.sendWithoutPoint();
            Pending pending = t.host.gps.singles.get("network");
            pending.respond(null);
            int reads = t.host.gps.accesses;
            switch (end) {
                case "permission": t.host.grants.remove("fine"); break;
                case "off": t.host.gps.enabled = false; break;
                case "stop": t.call("cancelFix"); break;
                case "page": t.page.loadUrl(t.page.url); break;
                case "role": t.call("configure", 1); break;
                case "pause": t.host.onPause(); break;
            }
            SystemClock.advance(1000);
            if (end.equals("permission")) t.sosState("denied");
            if (end.equals("off")) t.sosState("unavailable");
            t.host.grants.add("fine");
            t.host.gps.enabled = true;
            if (end.equals("pause")) t.host.onResume();
            pending.deliver(new Location());
            t.follow();
            SystemClock.advance(30_000);
            assert !t.active() && t.late().isEmpty() && t.host.gps.accesses == reads : end;
            t.empty();
        }
    }

    private static void blocked() {
        for (int role : new int[]{-1, 2, 3, 4}) {
            PhoneFixTest t = new PhoneFixTest(role);
            t.host.grants.add("fine");
            t.begin("hold");
            assert t.host.gps.accesses == 0;
        }
        PhoneFixTest t = participant(0);
        t.host.grants.add("fine");
        t.call("prepareFix", 0); // Unrelated transient activation does not suffice.
        t.call("beginSosFix", 0, 1);
        t.call("fixInput", "wrong-document", "hold");
        t.call("beginSosFix", 0, 2);
        t.input("manual");
        t.call("beginSosFix", 0, 3);
        t.input("hold");
        SystemClock.advance(500);
        t.call("beginSosFix", 0, 4);
        t.input("hold");
        t.call("beginSosFix", 1, 5);
        t.call("beginSosFix", 0, 5);
        t.input("confirm");
        t.call("beginSosFix", 0, 0);
        t.call("setRoute", "https://desk.invalid");
        t.begin("hold");
        t.call("setRoute", "");
        String old = t.page.marker;
        t.page.loadUrl(t.page.url);
        t.call("fixInput", old, "confirm");
        t.call("beginSosFix", 0, 6);
        t.host.onPause();
        t.begin("confirm");
        t.host.onResume();
        t.radioOn(120_000);
        t.begin("hold"); // Resuming an earlier alert.
        SystemClock.advance(2000);
        assert t.send().isEmpty();
        t.call("followSosFix", 0, t.token);
        assert !t.active() && t.late().isEmpty();
        assert t.host.request == -1 && t.host.gps.accesses == 0;
        t.empty();
    }

    private static void hold() {
        PhoneFixTest t = participant(0);
        t.host.grants.add("fine");
        t.page.gesture = false; // No userActivation at the first touch.
        t.begin("hold");
        assert t.host.gps.listeners.containsKey("gps");
        t.host.gps.emit("gps", new Location());
        assert t.take().isEmpty(); // Legacy read cannot bypass the hold.
        SystemClock.advance(1999);
        assert t.send().isEmpty();
        t.empty();

        t.begin("hold");
        t.input("release");
        t.empty();
        t.begin("hold");
        t.call("cancelSosFix", t.token);
        t.empty();
        t.begin("hold");
        SystemClock.advance(5000);
        t.empty();

        t.page.gesture = true;
        t.prepare();
        LocationListener listener = t.host.gps.listeners.get("gps");
        t.host.gps.emit("gps", new Location());
        t.begin("hold");
        t.call("cancelSosFix", t.token);
        assert listener == t.host.gps.listeners.get("gps");
        t.state("ready");
        t.begin("hold");
        SystemClock.advance(2000);
        assert t.send().contains("\"ageMs\":2000");
        t.empty();

        t.begin("hold");
        Location old = new Location();
        old.time -= 28_000_000_000L;
        t.host.gps.emit("fused", old);
        SystemClock.advance(2000);
        assert t.send().contains("\"ageMs\":30000");
        t.empty();

        t.begin("hold");
        SystemClock.advance(1999);
        t.host.defer = true;
        t.host.gps.emit("fused", new Location());
        int reads = t.host.gps.accesses;
        SystemClock.advance(1);
        String result = t.send();
        assert result.contains("\"ageMs\":1") && t.send().isEmpty();
        assert reads == t.host.gps.accesses;
        t.host.drain();
        t.input("release");
        t.follow();
        assert !t.active() && t.late().isEmpty();
        t.empty();
        fixture("[" + result + ",null]");
    }

    private static void firstOnly() {
        PhoneFixTest t = participant(1);
        t.host.grants.add("coarse");
        t.begin("hold");
        Location expired = new Location();
        expired.time -= 28_000_000_001L;
        t.host.gps.emit("gps", expired);
        SystemClock.advance(2000);
        Location before = new Location();
        assert t.send().isEmpty();
        t.input("release");
        assert !t.active();
        t.follow();
        t.sosState("preparing");
        t.radioOn(30_000); // Operator accepted, BLE stays active.
        assert t.active() && t.send().isEmpty() && t.take().isEmpty();
        assert !(boolean) t.call("isSosFixActive", 0, t.token);
        assert !(boolean) t.call("isSosFixActive", 1, t.token+1);
        SystemClock.advance(1);
        LocationListener listener = t.host.gps.listeners.get("gps");
        listener.onLocationChanged(before); // Delivered after send, measured earlier or at send.
        before.time--;
        listener.onLocationChanged(before);
        Location bad = new Location();
        bad.mock = true;
        listener.onLocationChanged(bad);
        bad.mock = false;
        bad.accuracy = Float.MAX_VALUE;
        listener.onLocationChanged(bad);
        assert t.late().isEmpty();
        t.host.defer = true;
        t.host.gps.emit("passive", new Location());
        SystemClock.advance(1);
        Location better = new Location();
        better.accuracy = 1;
        listener.onLocationChanged(better);
        t.host.drain();
        t.sosState("ready");
        assert t.host.gps.listeners.isEmpty() && HandlerThread.running == 0;
        assert t.call("takeLateFix", 0, t.token).equals("");
        assert t.call("takeLateFix", 1, t.token+1).equals("");
        String first = t.late();
        assert first.contains("\"accuracy\":25.0,\"ageMs\":1");
        int reads = t.host.gps.accesses;
        t.call("followSosFix", 1, t.token);
        listener.onLocationChanged(better);
        assert t.late().isEmpty() && t.active();
        SystemClock.advance(29_997);
        assert t.active();
        t.radioOn(120_000);
        SystemClock.advance(1);
        assert t.active() && t.late().isEmpty();
        SystemClock.advance(89_999);
        assert t.active();
        SystemClock.advance(1);
        t.sosState("expired");
        assert !t.active() && t.host.gps.accesses == reads;
        t.empty();
        fixture(first);
    }

    private static void accessible() {
        PhoneFixTest t = participant(0);
        t.host.grants.add("coarse");
        t.host.defer = true;
        t.begin("confirm");
        Location stale = new Location();
        assert t.send().isEmpty();
        SystemClock.advance(4000);
        t.follow();
        assert t.host.gps.accesses == 0;
        t.host.gps.cache.put("gps", stale);
        t.host.drain();
        t.sosState("preparing");
        assert t.host.gps.duration == 26_000 && t.late().isEmpty();
        t.host.gps.cache.put("network", new Location());
        SystemClock.advance(900);
        t.sosState("ready");
        assert t.late().contains("\"ageMs\":900");
        t.call("cancelFix");
        t.sosState("idle");
        assert !t.active();
        t.empty();

        PhoneFixTest early = participant(0);
        early.host.grants.add("fine");
        early.begin("hold");
        SystemClock.advance(2000);
        assert early.send().isEmpty();
        SystemClock.advance(10);
        early.host.gps.emit("gps", new Location()); // While the page seals the alert.
        assert early.late().isEmpty() && early.host.gps.listeners.isEmpty();
        early.follow();
        early.sosState("ready");
        assert !early.late().isEmpty() && early.late().isEmpty();
        early.call("cancelFix");
        early.empty();
    }

    private static void permission() {
        for (String answer : new String[]{"before", "after", "denied", "stop", "cancel", "timeout"}) {
            PhoneFixTest t = participant(0);
            t.begin("hold");
            SystemClock.advance(2000);
            assert t.host.request == -1 && t.send().isEmpty() && t.host.request == -1;
            t.radioOn(120_000);
            assert t.host.request == -1 && t.host.gps.accesses == 0;
            t.call("followSosFix", 0, t.token);
            t.sosState("preparing");
            assert t.host.request == PhoneFix.REQUEST;
            t.host.onPause();
            if (answer.equals("stop")) t.host.onStop();
            if (answer.equals("cancel")) t.call("cancelFix");
            SystemClock.advance(answer.equals("timeout") ? 30_000 : 29_500);
            assert !t.active() && t.host.gps.accesses == 0;
            if (answer.equals("after")) t.host.onResume();
            if (answer.equals("denied")) t.answer();
            else t.answer("coarse");
            if (!answer.equals("after")) {
                assert t.host.gps.accesses == 0;
                if (answer.equals("stop")) t.host.onStart();
                t.host.onResume();
            }
            if (answer.equals("before") || answer.equals("after")) {
                assert t.host.gps.duration == 500;
                SystemClock.advance(499);
                t.host.gps.emit("gps", new Location());
                assert !t.late().isEmpty();
                SystemClock.advance(1);
                assert t.active();
                SystemClock.advance(90_000);
                t.sosState("expired");
            } else {
                assert t.host.gps.accesses == 0;
                t.sosState(answer.equals("denied") ? "denied" : answer.equals("timeout") ? "expired" : "idle");
            }
            assert !t.active() && t.late().isEmpty();
            t.empty();
        }
        PhoneFixTest first = new PhoneFixTest(1);
        first.begin("confirm");
        assert first.send().isEmpty();
        first.follow();
        assert first.host.request == 10; // BLE comes before the optional permission.
        first.host.onPause();
        first.answer("connect", "scan");
        assert first.host.request == -1;
        first.host.onResume();
        assert first.host.request == PhoneFix.REQUEST;
        first.answer();
        first.sosState("denied");
        first.empty();
    }

    // Both orders of the Android callback and onResume. The provider may
    // deliver the only usable point while the page is sealing the base SOS.
    private static String bluetooth(int slot, boolean early, boolean resumeFirst) {
        PhoneFixTest t = new PhoneFixTest(slot);
        t.host.grants.add(slot == 0 ? "fine" : "coarse");
        t.begin("hold");
        SystemClock.advance(2000);
        LocationListener previous = t.host.gps.listeners.get("gps");
        Pending pending = t.host.gps.singles.get("fused");
        int reads = t.host.gps.accesses;
        assert t.send().isEmpty() && t.host.request == -1 && t.host.gps.accesses == reads;
        SystemClock.advance(1);
        if (early) previous.onLocationChanged(new Location());
        t.follow();
        assert t.host.request == 10;
        t.host.onPause();
        t.empty();
        SystemClock.advance(2000);
        pending.deliver(new Location());
        previous.onProviderDisabled("gps");
        assert t.host.gps.accesses == reads && !t.active() && t.late().isEmpty();
        if (resumeFirst) t.host.onResume();
        else t.answer("scan", "connect");
        assert t.host.gps.accesses == reads && !t.active() && t.late().isEmpty();
        assert t.page.states.isEmpty() : t.page.states;
        if (resumeFirst) t.answer("scan", "connect");
        else t.host.onResume();
        assert t.active();
        if (early) {
            assert t.host.gps.accesses == reads;
        } else {
            t.sosState("preparing");
            assert t.host.gps.duration == 27_999 && HandlerThread.running == 1;
            pending.deliver(new Location());
            previous.onLocationChanged(new Location());
            assert t.late().isEmpty();
            t.host.gps.emit("fused", new Location());
        }
        t.sosState("ready");
        assert t.call("takeLateFix", slot, t.token + 1).equals("");
        String point = t.late();
        assert point.contains(early ? "\"ageMs\":2000" : "\"ageMs\":0");
        assert t.late().isEmpty();
        t.radioOn(120_000);
        SystemClock.advance(27_998);
        assert t.active();
        SystemClock.advance(1);
        assert t.active();
        SystemClock.advance(90_000);
        assert !t.active();
        t.sosState("expired");
        t.empty();
        return point;
    }

    private static void bluetooth(boolean early) {
        String a = bluetooth(0, early, false);
        String b = bluetooth(1, early, true);
        fixture("[" + a + "," + b + "]");
    }

    private static void twoDialogs() {
        for (boolean resumeFirst : new boolean[]{true, false}) {
            for (String action : new String[]{"grant", "retry", "deny"}) {
                PhoneFixTest t = new PhoneFixTest(1);
                t.begin("confirm");
                assert t.send().isEmpty() && t.host.request == -1;
                t.follow();
                assert t.host.request == 10;
                t.host.onPause();
                SystemClock.advance(1000);
                if (resumeFirst) t.host.onResume();
                boolean retry = !action.equals("grant");
                if (retry) t.answer();
                else t.answer("scan", "connect");
                if (!resumeFirst) t.host.onResume();
                assert t.host.request == PhoneFix.REQUEST;
                t.host.onPause();
                if (retry) t.radioOn(120_000);
                assert t.host.request == PhoneFix.REQUEST;
                SystemClock.advance(2000);
                if (!resumeFirst) t.host.onResume();
                if (action.equals("deny")) t.answer();
                else t.answer("coarse");
                if (resumeFirst) {
                    assert t.host.gps.accesses == 0 && t.host.request == -1;
                    t.host.onResume();
                }
                if (retry) {
                    assert t.host.request == 10 && t.host.gps.accesses == 0;
                    t.host.onPause();
                    SystemClock.advance(3000);
                    if (resumeFirst) t.host.onResume();
                    else t.answer("connect", "scan");
                    assert !t.active() && t.host.gps.accesses == 0;
                    if (resumeFirst) t.answer("connect", "scan");
                    else t.host.onResume();
                }
                assert t.host.request == -1;
                if (action.equals("deny")) {
                    t.sosState("denied");
                    assert !t.active() && t.host.gps.accesses == 0;
                } else {
                    assert t.active() && t.host.gps.duration == (retry ? 24_000 : 27_000);
                    SystemClock.advance(t.host.gps.duration - 1);
                    t.host.gps.emit("gps", new Location());
                    assert !t.late().isEmpty() && t.late().isEmpty();
                    SystemClock.advance(1);
                    assert t.active();
                    SystemClock.advance(90_000);
                    t.sosState("expired");
                }
                t.empty();
            }
        }
    }

    private static void bluetoothLimits() {
        for (String action : new String[]{"stop", "cancel", "radio", "expired", "delayedTimer", "revoked",
                "shortHold", "pausedGesture"}) {
            PhoneFixTest t = new PhoneFixTest(0);
            t.host.grants.add("fine");
            if (action.equals("pausedGesture")) {
                t.host.onPause();
                t.input("confirm");
                t.host.onResume();
                t.call("beginSosFix", 0, ++t.token);
                assert t.host.gps.accesses == 0;
            } else {
                t.begin("hold");
                SystemClock.advance(action.equals("shortHold") ? 1999 : 2000);
            }
            assert t.send().isEmpty();
            int reads = t.host.gps.accesses;
            SystemClock.advance(1);
            if (!t.host.gps.listeners.isEmpty()) t.host.gps.emit("gps", new Location());
            t.follow();
            assert t.host.request == 10;
            t.host.onPause();
            switch (action) {
                case "stop": t.host.onStop(); break;
                case "cancel": t.call("cancelFix"); break;
                case "radio": t.call("setActive", 0, false, 0d); break;
                case "expired": SystemClock.advance(29_999); break;
                case "delayedTimer": SystemClock.now += 29_999_000_000L; break;
                case "revoked": t.host.grants.remove("fine"); break;
            }
            t.answer("scan", "connect");
            if (action.equals("stop")) t.host.onStart();
            t.host.onResume();
            t.host.grants.add("fine");
            t.follow();
            assert !t.active() && t.late().isEmpty() && t.host.request == -1 : action;
            assert t.host.gps.accesses == reads : action;
            t.empty();
        }

        PhoneFixTest t = participant(0);
        t.begin("confirm");
        assert t.send().isEmpty();
        t.follow();
        t.host.onPause();
        int sends = Central.sends;
        t.call("send", 0, 0, "base");
        assert Central.sends == sends + 1; // SOS does not wait for location consent.
        t.answer("fine");
        t.host.onResume();
        SystemClock.advance(1);
        t.host.gps.emit("fused", new Location());
        assert !t.late().isEmpty();
        t.host.defer = true;
        t.call("sendLateFix", 0, t.token, "late");
        t.host.onPause();
        t.host.drain();
        assert Central.sends == sends + 1 && !t.active();
        t.host.onResume();
        assert !t.active() && t.late().isEmpty();
        t.empty();
    }

    private static void revoke() {
        for (String action : new String[]{"stop", "pause", "pauseAfterRead", "reload", "role",
                "probe", "trial", "route", "radio", "denied", "deadline", "destroy"}) {
            PhoneFixTest t = participant(0);
            t.host.grants.add("fine");
            t.begin("confirm");
            assert t.send().isEmpty();
            t.follow();
            LocationListener listener = t.host.gps.listeners.get("gps");
            SystemClock.advance(1);
            if (!action.equals("pause")) listener.onLocationChanged(new Location());
            if (action.equals("pauseAfterRead") || action.equals("stop")) assert !t.late().isEmpty();
            switch (action) {
                case "stop": t.call("cancelFix"); t.sosState("idle"); break;
                case "pause":
                case "pauseAfterRead":
                    t.host.onPause();
                    t.sosState("idle");
                    t.host.onStop();
                    t.host.onStart();
                    t.host.onResume();
                    break;
                case "reload": t.page.loadUrl(t.page.url); break;
                case "role": t.call("configure", 1); break;
                case "probe": t.call("configureProbe", true, 1); break;
                case "trial": t.call("setTrialDepth", 3); break;
                case "route":
                    t.call("setRoute", "https://desk.invalid");
                    assert NetworkRoute.starts == 1;
                    t.call("setRoute", "");
                    break;
                case "radio": t.call("setActive", 0, false, 0d); break;
                case "denied":
                    t.host.grants.remove("fine");
                    assert !t.active();
                    t.sosState("denied");
                    t.host.grants.add("fine");
                    break;
                case "deadline": SystemClock.now += 29_999_000_000L; break; // Timer hasn't run.
                case "destroy": t.host.onDestroy(); break;
            }
            assert !t.active() && t.late().isEmpty() : action;
            int reads = t.host.gps.accesses;
            listener.onLocationChanged(new Location());
            t.call("followSosFix", 0, t.token);
            assert t.late().isEmpty() && t.host.gps.accesses == reads;
            t.call("cancelFix");
            t.empty();
        }
    }

    private static void edge() {
        PhoneFixTest t = participant(0);
        t.host.grants.add("fine");
        t.prepare();
        SystemClock.advance(119_900);
        t.begin("hold");
        SystemClock.advance(501);
        t.input("release");
        t.state("expired");
        t.empty();
        t.prepare();
        SystemClock.advance(119_900);
        t.begin("hold");
        SystemClock.advance(2000);
        assert t.send().isEmpty();
        t.follow();
        assert t.active() && t.host.gps.duration == 30_000;
        SystemClock.advance(1000);
        t.host.gps.cache.put("gps", new Location());
        SystemClock.advance(1000);
        assert !t.late().isEmpty();
        t.call("cancelFix");
        t.empty();

        PhoneFixTest next = participant(1);
        next.host.grants.add("fine");
        next.begin("confirm");
        assert next.send().isEmpty();
        next.follow();
        LocationListener previous = next.host.gps.listeners.get("gps");
        next.host.onPause();
        next.host.onResume();
        next.call("configure", 1);
        next.begin("confirm");
        assert next.send().isEmpty();
        next.follow();
        SystemClock.advance(50);
        previous.onLocationChanged(new Location());
        assert next.late().isEmpty();
        next.host.gps.emit("fused", new Location());
        assert !next.late().isEmpty();
        next.call("cancelFix");
        next.empty();
    }

    private WebView recover() {
        WebView old = page;
        assert old.client.onRenderProcessGone(old, null);
        assert old.destroyed && old.parent == null && host.pages == 1;
        SystemClock.advance(0);
        page = host.contentView;
        assert page != null && page != old && page.bridge != old.bridge;
        assert page.js && page.storage && page.blocked && page.url.equals("https://mesh.invalid/index.html");
        assert !page.marker.equals(old.marker) && host.pages == 2;
        assert page.client.shouldOverrideUrlLoading(page, "https://outside.invalid/");
        assert old.client.onRenderProcessGone(old, null);
        assert !page.destroyed && host.pages == 2;
        call("configure", slot);
        return old;
    }

    private static void renderer() {
        PhoneFixTest t = participant(0);
        if (Build.VERSION.SDK_INT < 26) {
            assert !t.page.client.onRenderProcessGone(t.page, null); // Default stub, API absent on device.
            t.host.onDestroy();
            return;
        }
        MainActivity startup = new MainActivity();
        WebView.finishLoad = false;
        startup.onCreate(null);
        WebView loading = startup.contentView;
        assert loading.marker == null;
        assert loading.client.onRenderProcessGone(loading, null) : "Renderer pierdut la pornire";
        WebView.finishLoad = true;
        startup.onStart();
        startup.onResume();
        SystemClock.advance(0);
        assert loading.destroyed && startup.pages == 2 && startup.contentView.marker != null;
        assert startup.request == -1 && startup.gps.accesses == 0;
        startup.onDestroy();

        assert t.page.chrome.onJsConfirm(t.page, t.page.url, "reset", new JsResult() {
            @Override public void confirm() { throw new AssertionError("Resetare veche"); }
        });
        AlertDialog reset = AlertDialog.open;
        WebView old = t.recover();
        assert AlertDialog.open == null;
        reset.confirm.accept(reset, 0);
        old.client.onPageStarted(old, old.url, null);
        old.client.onPageFinished(old, old.url);
        old.client.doUpdateVisitedHistory(old, old.url, true);
        assert t.host.onFixPage();
        assert t.page.client.onRenderProcessGone(t.page, null);
        SystemClock.advance(120_000);
        t.host.onPause();
        t.host.onStop();
        t.host.onStart();
        t.host.onResume();
        assert t.page.destroyed && t.host.pages == 2 && t.host.retry != null;
        t.host.retry.performClick();
        assert t.host.pages == 3 && t.host.contentView.url.equals(old.url);
        WebView manual = t.host.contentView;
        assert manual.client.onRenderProcessGone(manual, null);
        SystemClock.advance(120_000);
        assert t.host.pages == 3 && t.host.retry != null && manual.destroyed;
        t.host.onDestroy();

        PhoneFixTest closing = participant(1);
        assert closing.page.client.onRenderProcessGone(closing.page, null);
        closing.host.onDestroy();
        SystemClock.advance(0);
        assert closing.host.pages == 1;
        assert Central.starts == 0 && NetworkRoute.starts == 0;
    }

    private static void rendererFix() {
        for (String phase : new String[]{"hold", "search", "queued", "ready", "read"}) {
            PhoneFixTest t = participant(0);
            t.host.grants.add("fine");
            t.begin("hold");
            LocationListener listener = t.host.gps.listeners.get("gps");
            Pending single = t.host.gps.singles.get("fused");
            if (!phase.equals("hold")) {
                SystemClock.advance(2000);
                assert t.send().isEmpty();
                t.follow();
                assert t.active();
                SystemClock.advance(1);
                if (!phase.equals("search")) {
                    t.host.defer = phase.equals("queued");
                    listener.onLocationChanged(new Location());
                    t.host.defer = false;
                    if (phase.equals("read")) assert !t.late().isEmpty();
                }
            }
            int accesses = t.host.gps.accesses;
            WebView old = t.recover();
            t.empty();
            assert Central.open == 0 && t.host.request == -1;
            assert !t.active() && t.late().isEmpty() && t.send().isEmpty();
            t.call("beginSosFix", 0, t.token); // No gesture on the new page.
            call(old, "fixInput", t.page.marker, "confirm");
            call(old, "beginSosFix", 0, t.token);
            t.host.drain();
            assert t.host.gps.accesses == accesses && t.page.states.isEmpty() : phase;

            // Deliberately reuse the token. Neither the old bridge nor an
            // Android delivery to its listener can touch this new gesture.
            t.input("confirm");
            old.client.onPageStarted(old, old.url, null);
            old.client.doUpdateVisitedHistory(old, old.url, true);
            call(old, "cancelFix");
            t.call("beginSosFix", 0, t.token);
            call(old, "cancelSosFix", t.token);
            assert t.send().isEmpty();
            t.follow();
            SystemClock.advance(1);
            assert t.active() && !(boolean)call(old, "isSosFixActive", 0, t.token);
            single.deliver(new Location());
            listener.onLocationChanged(new Location());
            assert t.late().isEmpty();
            t.host.gps.emit("gps", new Location());
            assert call(old, "takeLateFix", 0, t.token).equals("");
            assert !t.late().isEmpty();
            t.host.onDestroy();
            t.empty();
        }
    }

    private static void rendererDialog() {
        for (boolean bluetooth : new boolean[]{true, false}) {
            for (boolean resumeFirst : new boolean[]{true, false}) {
                PhoneFixTest t = bluetooth ? new PhoneFixTest(1) : participant(1);
                if (bluetooth) t.host.grants.add("fine");
                t.begin("confirm");
                assert t.send().isEmpty();
                t.follow();
                assert t.host.request == (bluetooth ? 10 : PhoneFix.REQUEST);
                t.host.onPause();
                int reads = t.host.gps.accesses;
                WebView old = t.recover();
                t.radioOn(120_000); // Restored base alert, no follow-up.
                if (resumeFirst) t.host.onResume();
                if (bluetooth) t.answer("scan", "connect");
                else t.answer("coarse");
                if (!resumeFirst) t.host.onResume();
                call(old, "followSosFix", t.slot, t.token);
                SystemClock.advance(30_001);
                assert t.host.request == -1 && t.host.gps.accesses == reads;
                assert t.page.states.isEmpty() && !t.active() && t.late().isEmpty();
                assert Central.open == 1;
                t.empty();
                t.host.onDestroy();
                assert Central.open == 0;
            }
        }
    }

    private static void rendererRadio() {
        PhoneFixTest t = participant(0);
        t.call("setRoute", "https://desk.invalid");
        t.radioOn(120_000);
        assert Central.open == 1 && NetworkRoute.open == 1;
        Radio.Events oldRadio = Central.events;
        NetworkRoute.Listener oldRoute = NetworkRoute.listener;
        t.host.defer = true;
        t.call("send", 0, 0, "queued");
        t.call("confirmed", 0, "queued");
        t.call("setRelay", false);
        t.call("setActive", 0, false, 0d);
        t.call("configureProbe", true, 1);
        oldRadio.packet(0, 0, "queued");
        oldRoute.reply(0, "queued");
        t.host.defer = false;
        WebView old = t.recover();
        assert Central.open == 0 && NetworkRoute.open == 0;
        t.radioOn(120_000);
        assert Central.starts == 2 && Central.open == 1 && NetworkRoute.open == 0;
        int scripts = t.page.scripts.size();
        t.host.drain();
        call(old, "configure", Frame.DESK);
        call(old, "setRoute", "https://desk.invalid");
        call(old, "setTrialDepth", 3);
        call(old, "setActive", 0, true, System.currentTimeMillis() + 120_000d);
        call(old, "send", 0, 0, "old");
        oldRadio.status(1, 0, "ready");
        oldRadio.signal(-45);
        oldRadio.packet(0, 0, "old");
        oldRoute.reply(0, "old");
        oldRoute.status("ready");
        assert t.page.scripts.size() == scripts;
        assert Central.sends == 0 && Central.confirms == 0 && RelayService.changes == 0;
        assert Central.starts == 2 && Central.open == 1 && NetworkRoute.starts == 1;
        t.call("send", 0, 0, "original");
        assert Central.sends == 1;
        Central.events.packet(0, 0, "current");
        assert t.page.scripts.get(scripts).equals("window.meshFrame?.(0,0,'current','ble')");
        t.host.onDestroy();
        assert Central.open == 0 && NetworkRoute.open == 0;
    }

    public static void main(String[] args) {
        if (args.length > 0) {
            Build.VERSION.SDK_INT = Integer.parseInt(args[0]);
            switch (args[1]) {
                case "interval": minimumInterval(); return;
                case "busy": busyUi(); return;
                case "cache": lateCache(); return;
                case "age": expiringPoint(); return;
                case "window": expiringWindow(); return;
                case "single": single(); return;
                case "networkHold": networkHold(); return;
                case "worker": worker(); return;
                case "pendingStart": pendingStart(); return;
                case "pendingFollow": pendingFollow(); return;
                case "changedPermission": changedPermission(true); changedPermission(false); return;
                case "outage": outage(false); return;
                case "queuedOutage": outage(true); return;
                case "budget": budget(); return;
                case "retryLimits": retryLimits(); return;
                case "unreadLimits": unreadLimits(); return;
                case "revokeAfterRead": revokeAfterRead(); return;
                case "queuedSession": queuedSession(); return;
                case "dialogAfterRead": dialogAfterRead(); return;
                case "revokeDuringRetry": revokeDuringRetry(); return;
                case "networkSingle":
                case "singleDuration":
                case "singleRetry":
                case "restored":
                case "failed":
                    fixture("[" + recoveredPoint(0, args[1]) + "," + recoveredPoint(1, args[1]) + "]");
                    return;
                case "again": secondAttempt(); return;
                case "consent": consent(); return;
                case "blocked": blocked(); return;
                case "hold": hold(); return;
                case "first": firstOnly(); return;
                case "accessible": accessible(); return;
                case "permission": permission(); return;
                case "bluetooth": bluetooth(false); return;
                case "early": bluetooth(true); return;
                case "twoDialogs": twoDialogs(); return;
                case "bluetoothLimits": bluetoothLimits(); return;
                case "revoke": revoke(); return;
                case "edge": edge(); return;
                case "renderer": renderer(); return;
                case "rendererFix": rendererFix(); return;
                case "rendererDialog": rendererDialog(); return;
                case "rendererRadio": rendererRadio(); return;
                case "script": System.out.print(new PhoneFixTest(0).page.capture); return;
                default: throw new AssertionError(args[1]);
            }
        }
        gate();
        dialog();
        fused();
        providerFailures();
        samples();
        cancel();
        radio();
    }
}
