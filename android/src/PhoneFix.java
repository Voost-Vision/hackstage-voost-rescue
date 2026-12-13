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

// One foreground preparation, optionally continued for one new SOS.
// The synchronous WebView read never queries a provider or waits for the UI.
final class PhoneFix {
    static final int REQUEST = 11;
    private static final long MAX_AGE_NS = 30_000_000_000L;
    private static final long HOLD_MS = 2_000L;
    private static final long GESTURE_TIMEOUT_MS = 5_000L;
    private static final long FOLLOW_MS = 30_000L;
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
        if (!resumed || slot < 0 || slot >= Frame.DESK) return;
        Attempt attempt = new Attempt(slot, true);
        if (current.compareAndSet(null, attempt)) host.runOnUiThread(attempt::begin);
    }

    String take(int slot) {
        Attempt attempt = current.get();
        return attempt == null || !attempt.manual || attempt.token != 0 ? "" : attempt.finish(slot, "idle");
    }

    void beginSos(int slot, int token, boolean hold, long start) {
        if (token <= 0 || !resumed) return;
        Attempt attempt = current.get();
        if (attempt == null) {
            attempt = new Attempt(slot, false);
            if (!current.compareAndSet(null, attempt)) return;
        } else if (attempt.slot != slot || !attempt.manual || attempt.token != 0) return;
        attempt.holdUntil = hold ? start + HOLD_MS : 0;
        attempt.gestureDeadline = start + GESTURE_TIMEOUT_MS;
        attempt.token = token;
        if (!attempt.manual) host.runOnUiThread(attempt::begin);
        else if (attempt.deadline < attempt.gestureDeadline) {
            // A new explicit hold may cross the end of the optional warm-up.
            attempt.deadline = attempt.gestureDeadline;
            attempt.expireAtDeadline();
            host.runOnUiThread(attempt::renewHold);
        }
    }

    void release() {
        Attempt attempt = current.get();
        if (attempt != null && attempt.holdUntil != 0) cancelSos(attempt.token);
    }

    void cancelSos(int token) {
        Attempt attempt = current.get();
        if (attempt == null || token <= 0 || token != attempt.token || attempt.sent()) return;
        if (!attempt.manual) cancel();
        else {
            attempt.token = 0;
            attempt.deadline = attempt.manualDeadline;
            if (SystemClock.elapsedRealtime() >= attempt.deadline) attempt.finish(-1, "expired");
        }
    }

    private Attempt matching(int slot, int token) {
        Attempt attempt = current.get();
        return attempt != null && attempt.slot == slot && token > 0 && token == attempt.token ? attempt : null;
    }

    String takeSos(int slot, int token) {
        Attempt attempt = matching(slot, token);
        if (attempt == null || attempt.sent()) return "";
        long now = SystemClock.elapsedRealtime();
        if (now < attempt.holdUntil || now >= attempt.gestureDeadline) {
            cancelSos(token);
            return "";
        }
        return attempt.send();
    }

    // Both initial transmission and acceptance may change the BLE deadline.
    // Neither grants permission nor moves the location deadline.
    void radio(int slot, boolean enabled) {
        Attempt attempt = current.get();
        if (attempt == null) return;
        if (enabled && attempt.slot == slot && attempt.sent()) attempt.radio = true;
        else cancel();
    }

    void follow(int slot, int token) {
        Attempt attempt = matching(slot, token);
        if (attempt == null || !attempt.sent() || !attempt.radio) {
            host.runOnUiThread(() -> host.sosFixStatus(slot, token, "unavailable"));
            return;
        }
        if (attempt.following) return;
        attempt.following = true;
        host.runOnUiThread(attempt::follow);
    }

    boolean active(int slot, int token) {
        Attempt attempt = matching(slot, token);
        if (attempt == null || !attempt.following || !attempt.validWindow() || !host.canPrepareFix(slot, true))
            return false;
        return attempt.permissionValid();
    }

    String takeLate(int slot, int token) {
        Attempt attempt = matching(slot, token);
        if (attempt == null || !attempt.frozen || !active(slot, token)) return "";
        synchronized (attempt.points) {
            long now = SystemClock.elapsedRealtimeNanos();
            if (!attempt.validWindow() || attempt.points.isEmpty()) return "";
            // Retain the revocation signal for retries, never the point.
            return attempt.points.remove(0).json(now);
        }
    }

    void cancel() {
        Attempt attempt = current.get();
        if (attempt != null) attempt.finish(-1, "idle");
    }

    boolean requestingPermission() { return requesting; }

    void pause() {
        resumed = false;
        // The system dialog itself pauses the activity. Only an unanswered
        // permission request can survive this pause, never a provider or fix.
        Attempt attempt = current.get();
        if (attempt != null && !(requesting && waiting == attempt) &&
                !(attempt.sent() && host.radioPermissionPending() && attempt.manager == null && !attempt.frozen))
            cancel();
    }

    void stop() {
        // A permission sheet may pause us. Leaving the activity irrevocably
        // closes an SOS window, including a sheet awaiting its answer.
        Attempt attempt = current.get();
        if (attempt != null && attempt.token != 0) cancel();
    }

    void resume() {
        resumed = true;
        continueAfterDialog();
        radioResult();
    }

    void radioResult() {
        Attempt attempt = current.get();
        if (attempt != null && attempt.deferred && resumed && !host.radioPermissionPending())
            attempt.follow();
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
                    accuracy > 0 && Math.ceil(accuracy * 10d) + 1 <= 0x3fffffff;
        }

        String json(long now) {
            return "{\"lat\":" + lat + ",\"lon\":" + lon + ",\"accuracy\":" + accuracy +
                    ",\"ageMs\":" + (now - time) / 1_000_000L + "}";
        }
    }

    private final class Attempt implements LocationListener {
        final int slot;
        final boolean manual;
        final long manualDeadline;
        volatile long deadline;
        volatile int token;
        long holdUntil, gestureDeadline;
        volatile long sentAt;
        volatile boolean radio, following, frozen;
        boolean deferred;
        final Handler timer = new Handler(Looper.getMainLooper());
        final ArrayList<Point> points = new ArrayList<>();
        final ArrayList<CancellationSignal> singles = new ArrayList<>();
        final Runnable refresh = this::refresh;
        final Runnable retry = this::retryCache;
        HandlerThread cacheThread;
        Handler cacheReader;
        LocationManager manager;
        volatile String permission;
        volatile String state;

        Attempt(int slot, boolean manual) {
            this.slot = slot;
            this.manual = manual;
            long now = SystemClock.elapsedRealtime();
            manualDeadline = now + WINDOW_MS;
            deadline = manual ? manualDeadline : now + GESTURE_TIMEOUT_MS;
        }

        boolean sent() { return sentAt != 0; }

        boolean eligible() {
            if (current.get() != this) return false;
            if (SystemClock.elapsedRealtime() >= deadline) finish(-1, "expired");
            else if (!resumed || !host.canPrepareFix(slot, sent()) || !host.onFixPage()) finish(-1, "unavailable");
            else return true;
            return false;
        }

        void expireAtDeadline() {
            timer.postDelayed(() -> {
                if (SystemClock.elapsedRealtime() >= deadline) finish(-1, "expired");
            }, Math.max(0, deadline - SystemClock.elapsedRealtime()));
        }

        boolean permissionValid() {
            if (permission == null || granted(permission)) return true;
            finish(-1, "denied");
            return false;
        }

        void begin() {
            // The accessible click can synchronously reach send() before this
            // UI task. The same attempt remains available to follow().
            if (sent() || !eligible()) return;
            expireAtDeadline();
            report("preparing");
            if (granted(COARSE) || granted(FINE)) listen();
            else if (manual) requestPermission();
        }

        void renewHold() {
            if (token != 0 && !sent() && permission != null && permissionValid()) listen();
        }

        void requestPermission() {
            if (!eligible() || requesting) return;
            waiting = this;
            requesting = true;
            try {
                host.requestPermissions(new String[]{COARSE, FINE}, REQUEST);
            } catch (RuntimeException unavailable) {
                requesting = false;
                finish(-1, "unavailable");
            }
        }

        String send() {
            if (!host.canPrepareFix(slot, false)) {
                finish(-1, "unavailable");
                return "";
            }
            if (!permissionValid()) return "";
            Point point;
            long now;
            synchronized (points) {
                now = SystemClock.elapsedRealtimeNanos();
                if (!validWindow()) return "";
                point = best(now);
                points.clear();
                if (point != null) {
                    if (!current.compareAndSet(this, null)) return "";
                } else {
                    deadline = now / 1_000_000L + FOLLOW_MS;
                    sentAt = now;
                    state = null;
                }
            }
            if (point != null) {
                dispose("idle");
                return resumed && granted(permission) ? point.json(now) : "";
            }
            expireAtDeadline();
            return "";
        }

        void follow() {
            if (current.get() != this) return;
            deferred = host.radioPermissionPending();
            if (deferred || !eligible()) return;
            if (frozen) {
                refresh();
                return;
            }
            report("preparing");
            if (!permissionValid()) return;
            if (granted(COARSE) || granted(FINE)) listen();
            else requestPermission();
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
                if (!listening && !readable && !frozen) finish(-1, "unavailable");
                else refresh();
            } catch (RuntimeException unavailable) {
                finish(-1, "unavailable");
            }
        }

        boolean validWindow() {
            return current.get() == this && resumed && SystemClock.elapsedRealtime() < deadline;
        }

        boolean live() { return validWindow() && !frozen; }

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
                if (!permissionValid()) return;
                readCache();
            }
            // Neither UI congestion nor the expiry of a previous sample
            // should defer the next read past the end of the hold.
            // The deadline can advance between this read and the next one
            // (hold across a warm-up boundary, or SOS without a point).
            // The next task rechecks live() before accessing the provider.
            if (live()) cacheReader.postDelayed(retry, CACHE_RETRY_MS);
        }

        @Override public void onLocationChanged(Location location) {
            if (offer(location)) host.runOnUiThread(refresh);
        }

        @Override public void onProviderDisabled(String provider) {
            host.runOnUiThread(() -> {
                if (current.get() != this || frozen) return;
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
                if (sent()) {
                    if (next.time <= sentAt) return false;
                    points.add(next);
                    frozen = true;
                    return true;
                }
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
            if (frozen) {
                if (!permissionValid()) return;
                stopListening();
                if (following) report("ready");
                return;
            }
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
            boolean ready = !sent() && newest != 0 && now / 1_000_000L < readyUntil;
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
                if (following) host.sosFixStatus(slot, token, value);
                else if (manual && !sent()) host.fixStatus(slot, value);
            }
        }

        void stopListening() {
            timer.removeCallbacks(refresh);
            if (cacheThread != null) {
                cacheThread.quit();
                cacheThread = null;
            }
            for (CancellationSignal signal : singles) {
                try { signal.cancel(); } catch (RuntimeException ignored) {}
            }
            singles.clear();
            if (manager != null) {
                try { manager.removeUpdates(this); } catch (RuntimeException ignored) {}
                manager = null;
            }
        }

        String finish(int requested, String result) {
            long now;
            Point point;
            synchronized (points) {
                if ("expired".equals(result) && SystemClock.elapsedRealtime() < deadline) return "";
                if (!current.compareAndSet(this, null)) return "";
                now = SystemClock.elapsedRealtimeNanos();
                point = resumed && requested == slot && now / 1_000_000L < deadline ? best(now) : null;
                points.clear();
            }
            dispose(result);
            return point != null && granted(permission) ? point.json(now) : "";
        }

        void dispose(String result) {
            host.runOnUiThread(() -> {
                timer.removeCallbacksAndMessages(null);
                if (waiting == this) waiting = null;
                stopListening();
                if (sent()) host.sosFixStatus(slot, token, result);
                else if (manual && current.get() == null) host.fixStatus(slot, result);
            });
        }
    }
}
