package ro.voost.mesh;

import android.location.Location;
import android.location.LocationListener;
import android.os.Build;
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
        t.host.gps.noGps = true;
        Location approx = new Location();
        approx.accuracy = 2200;
        t.host.gps.cache.put("fused", approx);
        t.answer("coarse");
        assert t.host.gps.accesses == 0;
        t.host.onStart();
        assert t.host.gps.accesses == 0;
        t.host.onResume();
        t.state("ready");
        assert t.host.gps.listeners.containsKey("passive");
        assert t.take().equals("{\"lat\":10.0,\"lon\":-20.0,\"accuracy\":2200.0,\"ageMs\":0}");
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
        t.state("ready");
        t.host.gps.listeners.get("passive").onLocationChanged(new Location());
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

    public static void main(String[] args) {
        gate();
        dialog();
        samples();
        cancel();
        radio();
        System.out.println("OK · pagină, gest, roluri, refuz, precizie, consum unic, pauză, expirare și reluare BLE simulate");
    }
}
