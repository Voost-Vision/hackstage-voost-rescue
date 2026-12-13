package ro.voost.mesh;

import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager.Pending;
import android.location.LocationRequest;
import android.os.Build;
import android.os.HandlerThread;
import android.os.SystemClock;
import android.webkit.WebView;

import java.lang.reflect.Method;
import java.util.Arrays;

public final class PhoneFixTest {
    private final MainActivity host = new MainActivity();
    private final WebView page;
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

    private void prepare() { call("prepareFix", slot); }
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
        for (Pending p : host.gps.singles.values()) assert p.signal.isCanceled();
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
        System.out.println("[" + point + "," + (missing.isEmpty() ? "null" : missing) + "]");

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
        System.out.println("[" + point + "," + (denied.isEmpty() ? "null" : denied) + "]");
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
                case "again": secondAttempt(); return;
                case "consent": consent(); return;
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
