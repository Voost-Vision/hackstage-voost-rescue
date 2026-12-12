package ro.voost.mesh;

import android.Manifest;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.location.LocationRequest;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import java.util.ArrayList;
import java.util.concurrent.atomic.AtomicReference;

// One explicit preparation in the foreground. Android callbacks run on the UI
// thread. The synchronous WebView read must never wait for that thread or GPS.
final class PhoneFix {
    static final int REQUEST = 11;
    private static final long MAX_AGE_NS = 30_000_000_000L;
    private static final long WINDOW_MS = 120_000L;
    private static final String FINE = Manifest.permission.ACCESS_FINE_LOCATION;
    private static final String COARSE = Manifest.permission.ACCESS_COARSE_LOCATION;
    private final MainActivity host;
    private final AtomicReference<Attempt> current = new AtomicReference<>();
    private boolean resumed, requesting;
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
        final Runnable refresh = () -> update(null);
        LocationManager manager;
        String permission;
        String state;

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
                // Start both active providers immediately. Network is cache-only.
                boolean listening = subscribe(LocationManager.GPS_PROVIDER, 1000);
                listening |= subscribe(LocationManager.FUSED_PROVIDER, 1000);
                listening |= subscribe(LocationManager.PASSIVE_PROVIDER, LocationRequest.PASSIVE_INTERVAL);
                for (String provider : new String[]{LocationManager.GPS_PROVIDER, LocationManager.PASSIVE_PROVIDER,
                        LocationManager.FUSED_PROVIDER, LocationManager.NETWORK_PROVIDER}) {
                    if (current.get() != this) return;
                    Location cached;
                    try {
                        cached = manager.getLastKnownLocation(provider);
                    } catch (RuntimeException unavailable) {
                        continue;
                    }
                    update(cached);
                }
                if (!listening && !"ready".equals(state)) finish(-1, "unavailable");
            } catch (RuntimeException unavailable) {
                finish(-1, "unavailable");
            }
        }

        boolean subscribe(String provider, long interval) {
            if (current.get() != this) return false;
            try {
                if (!manager.isProviderEnabled(provider)) return false;
                LocationRequest request = new LocationRequest.Builder(interval).setMinUpdateIntervalMillis(1000)
                        .setDurationMillis(deadline - SystemClock.elapsedRealtime()).build();
                manager.requestLocationUpdates(provider, request, host.getMainExecutor(), this);
                return true;
            } catch (RuntimeException unavailable) {
                // A failed provider must not cancel the other subscriptions.
                return false;
            }
        }

        @Override public void onLocationChanged(Location location) { update(location); }

        @Override public void onProviderDisabled(String provider) {
            if (current.get() != this) return;
            try {
                if (manager.isLocationEnabled()) return;
            } catch (RuntimeException ignored) {}
            finish(-1, "unavailable");
        }

        void update(Location location) {
            if (!eligible()) return;
            long now = SystemClock.elapsedRealtimeNanos();
            Point next = location != null && !location.isMock() && location.hasAccuracy()
                    ? new Point(location) : null;
            Point best;
            synchronized (points) {
                if (current.get() != this) return;
                // Keep a less precise sample only if it can still win after an
                // older one expires. Never retain the full Android Location.
                points.removeIf(p -> !p.valid(now));
                if (next != null && next.valid(now)) {
                    for (Point p : points)
                        if (p.time >= next.time && p.accuracy <= next.accuracy) return;
                    points.removeIf(p -> next.time >= p.time && next.accuracy <= p.accuracy);
                    points.add(next);
                }
                best = best(now);
            }
            timer.removeCallbacks(refresh);
            if (best != null) timer.postDelayed(refresh, (MAX_AGE_NS - (now - best.time)) / 1_000_000L + 1);
            report(best == null ? "preparing" : "ready");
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
            long now = SystemClock.elapsedRealtimeNanos();
            Point point;
            synchronized (points) {
                point = requested == slot && now / 1_000_000L < deadline ? best(now) : null;
                points.clear();
            }
            host.runOnUiThread(() -> {
                timer.removeCallbacksAndMessages(null);
                if (waiting == this) waiting = null;
                if (manager != null) {
                    try { manager.removeUpdates(this); } catch (RuntimeException ignored) {}
                }
                if (current.get() == null) host.fixStatus(slot, result);
            });
            return point != null && granted(permission) ? point.json(now) : "";
        }
    }
}
