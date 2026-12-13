package ro.voost.mesh;

import android.Manifest;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.location.LocationRequest;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.SystemClock;

import java.util.ArrayList;
import java.util.concurrent.atomic.AtomicReference;

// One explicit foreground preparation. Publish samples before posting UI work.
// The synchronous WebView read never queries a provider or waits for the UI.
final class PhoneFix {
    static final int REQUEST = 11;
    private static final long MAX_AGE_NS = 30_000_000_000L;
    private static final long HOLD_MS = 2_000L;
    private static final long UPDATE_MS = 500L;
    private static final long CACHE_RETRY_MS = 900L;
    private static final long WINDOW_MS = 120_000L;
    private static final String FINE = Manifest.permission.ACCESS_FINE_LOCATION;
    private static final String COARSE = Manifest.permission.ACCESS_COARSE_LOCATION;
    private final MainActivity host;
    private final AtomicReference<Attempt> current = new AtomicReference<>();
    private volatile boolean resumed;
    private boolean requesting;
    private Attempt waiting;

    PhoneFix(MainActivity host) { this.host = host; }

    void prepare(int slot) {
        if (slot < 0 || slot >= Frame.DESK) return;
        Attempt attempt = new Attempt(slot);
        if (current.compareAndSet(null, attempt)) host.runOnUiThread(attempt::begin);
    }

    String take(int slot) {
        Attempt attempt = current.get();
        return attempt == null ? "" : attempt.finish(slot, "idle");
    }

    void cancel() { take(-1); }

    boolean requestingPermission() { return requesting; }

    void pause() {
        resumed = false;
        // The system dialog itself pauses the activity. Only an unanswered
        // permission request can survive this pause, never a provider or fix.
        if (!requesting) cancel();
    }

    void resume() {
        resumed = true;
        continueAfterDialog();
    }

    void permissionResult() {
        requesting = false;
        continueAfterDialog();
    }

    private void continueAfterDialog() {
        if (!resumed || requesting || waiting == null) return;
        Attempt attempt = waiting;
        waiting = null;
        attempt.listen();
    }

    private boolean granted(String permission) {
        try {
            return host.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
        } catch (SecurityException denied) {
            return false;
        }
    }

    private static final class Point {
        final double lat, lon;
        final float accuracy;
        final long time;

        Point(Location location) {
            lat = location.getLatitude();
            lon = location.getLongitude();
            accuracy = location.getAccuracy();
            time = location.getElapsedRealtimeNanos();
        }

        boolean valid(long now) {
            return time > 0 && time <= now && now - time <= MAX_AGE_NS &&
                    lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180 &&
                    accuracy > 0 && accuracy < Float.POSITIVE_INFINITY;
        }

        String json(long now) {
            return "{\"lat\":" + lat + ",\"lon\":" + lon + ",\"accuracy\":" + accuracy +
                    ",\"ageMs\":" + (now - time) / 1_000_000L + "}";
        }
    }

    private final class Attempt implements LocationListener {
        final int slot;
        final long deadline = SystemClock.elapsedRealtime() + WINDOW_MS;
        final Handler timer = new Handler(Looper.getMainLooper());
        final ArrayList<Point> points = new ArrayList<>();
        final ArrayList<CancellationSignal> singles = new ArrayList<>();
        final Runnable refresh = this::refresh;
        final Runnable retry = this::retryCache;
        HandlerThread cacheThread;
        Handler cacheReader;
        LocationManager manager;
        String permission;
        volatile String state;

        Attempt(int slot) { this.slot = slot; }

        boolean eligible() {
            if (current.get() != this) return false;
            if (SystemClock.elapsedRealtime() >= deadline) finish(-1, "expired");
            else if (!resumed || !host.canPrepareFix(slot)) finish(-1, "unavailable");
            else return true;
            return false;
        }

        void begin() {
            if (!eligible()) return;
            timer.postDelayed(() -> finish(-1, "expired"), deadline - SystemClock.elapsedRealtime());
            host.checkFixGesture(value -> {
                if (!eligible()) return;
                if (!"true".equals(value) || requesting) {
                    finish(-1, "unavailable");
                    return;
                }
                report("preparing");
                if (granted(COARSE) || granted(FINE)) {
                    listen();
                    return;
                }
                if (current.get() != this) return;
                waiting = this;
                requesting = true;
                try {
                    host.requestPermissions(new String[]{COARSE, FINE}, REQUEST);
                } catch (RuntimeException unavailable) {
                    requesting = false;
                    finish(-1, "unavailable");
                }
            });
        }

        void listen() {
            if (!eligible()) return;
            permission = granted(FINE) ? FINE : COARSE;
            if (!granted(permission)) {
                finish(-1, "denied");
                return;
            }
            try {
                manager = host.getSystemService(LocationManager.class);
                if (manager == null || !manager.isLocationEnabled()) {
                    finish(-1, "unavailable");
                    return;
                }
                // Read existing fixes first. The provider may have a cached point
                // even if it cannot currently deliver live updates.
                boolean readable = readCache();
                boolean listening = subscribe(LocationManager.FUSED_PROVIDER, UPDATE_MS);
                listening |= subscribe(LocationManager.GPS_PROVIDER, UPDATE_MS);
                listening |= subscribe(LocationManager.PASSIVE_PROVIDER, LocationRequest.PASSIVE_INTERVAL);
                if (!listening && !readable) finish(-1, "unavailable");
                else refresh();
            } catch (RuntimeException unavailable) {
                finish(-1, "unavailable");
            }
        }

        boolean live() {
            return current.get() == this && resumed && SystemClock.elapsedRealtime() < deadline;
        }

        boolean subscribe(String provider, long interval) {
            if (!live()) return false;
            try {
                if (!manager.isProviderEnabled(provider)) return false;
            } catch (RuntimeException unavailable) {
                return false;
            }
            // Ask separately for an immediate estimate and for continuing
            // updates. Either operation can fail independently of the other.
            boolean started = false;
            if (interval != LocationRequest.PASSIVE_INTERVAL && live()) {
                try {
                    CancellationSignal signal = new CancellationSignal();
                    LocationRequest once = new LocationRequest.Builder(0)
                            .setQuality(FINE.equals(permission) ? LocationRequest.QUALITY_HIGH_ACCURACY
                                    : LocationRequest.QUALITY_BALANCED_POWER_ACCURACY)
                            .setDurationMillis(Math.min(HOLD_MS, deadline - SystemClock.elapsedRealtime())).build();
                    manager.getCurrentLocation(provider, once, signal, Runnable::run, this::onLocationChanged);
                    singles.add(signal);
                    started = true;
                } catch (RuntimeException unavailable) { /* Keep the subscription below. */ }
            }
            if (!live()) return started;
            try {
                // Do not filter out a useful second observation after a bad one.
                LocationRequest request = new LocationRequest.Builder(interval).setMinUpdateIntervalMillis(0)
                        .setDurationMillis(deadline - SystemClock.elapsedRealtime()).build();
                manager.requestLocationUpdates(provider, request, Runnable::run, this);
                return true;
            } catch (RuntimeException unavailable) {
                return started;
            }
        }

        boolean readCache() {
            boolean readable = false, changed = false;
            for (String provider : new String[]{LocationManager.FUSED_PROVIDER, LocationManager.GPS_PROVIDER,
                    LocationManager.PASSIVE_PROVIDER, LocationManager.NETWORK_PROVIDER}) {
                if (!live()) break;
                try {
                    Location cached = manager.getLastKnownLocation(provider);
                    readable = true; // An empty cache may fill without a subscription.
                    changed |= offer(cached);
                } catch (RuntimeException unavailable) { /* Try the other providers. */ }
            }
            if (changed) host.runOnUiThread(refresh);
            return readable;
        }

        void retryCache() {
            if (!live()) return;
            if ("preparing".equals(state)) {
                if (!granted(permission)) {
                    finish(-1, "denied");
                    return;
                }
                readCache();
            }
            // Neither UI congestion nor the expiry of a previous sample
            // should defer the next read past the end of the hold.
            if (live() && deadline - SystemClock.elapsedRealtime() > CACHE_RETRY_MS)
                cacheReader.postDelayed(retry, CACHE_RETRY_MS);
        }

        @Override public void onLocationChanged(Location location) {
            if (offer(location)) host.runOnUiThread(refresh);
        }

        @Override public void onProviderDisabled(String provider) {
            host.runOnUiThread(() -> {
                if (current.get() != this) return;
                try {
                    if (manager.isLocationEnabled()) return;
                } catch (RuntimeException ignored) {}
                finish(-1, "unavailable");
            });
        }

        // Called from Android's delivery thread, the cache reader or setup.
        // Never hold the points lock while calling Android services or the page.
        boolean offer(Location location) {
            if (!live() || location == null || location.isMock() || !location.hasAccuracy()) return false;
            Point next = new Point(location);
            synchronized (points) {
                long now = SystemClock.elapsedRealtimeNanos();
                if (!live() || !next.valid(now)) return false;
                // Keep a less precise sample only if it can still win after an
                // older one expires. Never retain the full Android Location.
                points.removeIf(p -> !p.valid(now));
                for (Point p : points)
                    if (p.time >= next.time && p.accuracy <= next.accuracy) return false;
                points.removeIf(p -> next.time >= p.time && next.accuracy <= p.accuracy);
                points.add(next);
                return true;
            }
        }

        void refresh() {
            if (!eligible()) return;
            long newest = 0;
            long nextCheck = deadline;
            long now;
            synchronized (points) {
                now = SystemClock.elapsedRealtimeNanos();
                points.removeIf(p -> !p.valid(now));
                for (Point p : points) {
                    newest = Math.max(newest, p.time);
                    nextCheck = Math.min(nextCheck, (p.time + MAX_AGE_NS) / 1_000_000L + 1);
                }
            }
            // The most precise sample may expire first. Any valid fallback
            // covering a new two-second hold is enough to report readiness.
            long readyUntil = Math.min(deadline, (newest + MAX_AGE_NS) / 1_000_000L) - HOLD_MS;
            boolean ready = newest != 0 && now / 1_000_000L < readyUntil;
            if (ready) nextCheck = Math.min(nextCheck, readyUntil);
            timer.removeCallbacks(refresh);
            if (nextCheck < deadline) timer.postDelayed(refresh, nextCheck - now / 1_000_000L);
            report(ready ? "ready" : "preparing");

            // A provider can update its cache without notifying us. Retry only
            // while looking for a point, off the UI and WebView bridge threads.
            if (!ready && cacheReader == null && live() && deadline - SystemClock.elapsedRealtime() > CACHE_RETRY_MS) {
                cacheThread = new HandlerThread("SOS location cache");
                cacheThread.start();
                cacheReader = new Handler(cacheThread.getLooper());
                cacheReader.postDelayed(retry, CACHE_RETRY_MS);
            }
        }

        Point best(long now) {
            Point best = null;
            for (Point p : points) {
                if (p.valid(now) && (best == null || p.accuracy < best.accuracy ||
                        (p.accuracy == best.accuracy && p.time > best.time))) best = p;
            }
            return best;
        }

        void report(String value) {
            if (current.get() == this && !value.equals(state)) {
                state = value;
                host.fixStatus(slot, value);
            }
        }

        String finish(int requested, String result) {
            if (!current.compareAndSet(this, null)) return "";
            long now;
            Point point;
            synchronized (points) {
                now = SystemClock.elapsedRealtimeNanos();
                point = resumed && requested == slot && now / 1_000_000L < deadline ? best(now) : null;
                points.clear();
            }
            host.runOnUiThread(() -> {
                timer.removeCallbacksAndMessages(null);
                if (waiting == this) waiting = null;
                if (cacheThread != null) cacheThread.quit();
                for (CancellationSignal signal : singles) {
                    try { signal.cancel(); } catch (RuntimeException ignored) {}
                }
                if (manager != null) {
                    try { manager.removeUpdates(this); } catch (RuntimeException ignored) {}
                }
                if (current.get() == null) host.fixStatus(slot, result);
            });
            return point != null && granted(permission) ? point.json(now) : "";
        }
    }
}
