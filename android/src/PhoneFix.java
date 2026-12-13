package ro.voost.mesh;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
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
import java.util.function.BooleanSupplier;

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

    // Taking the case can shorten BLE to the search window. Sealing the
    // point may restore the original end, never start another 120 seconds.
    long radio(int slot, long until) {
        Attempt attempt = current.get();
        if (attempt == null) return until;
        if (until <= System.currentTimeMillis() || attempt.slot != slot || !attempt.sent()) {
            cancel();
            return until;
        }
        if (attempt.radioLimit == 0) attempt.radioLimit = until;
        return Math.min(until, attempt.radioLimit);
    }

    void follow(int slot, int token) {
        Attempt attempt = matching(slot, token);
        if (attempt == null || !attempt.sent() || attempt.radioLimit == 0) {
            host.runOnUiThread(() -> host.sosFixStatus(slot, token, "unavailable"));
            return;
        }
        // The radio activation runs on this same queue. Do not let a queued
        // provider event publish "ready" ahead of a permission dialog.
        host.runOnUiThread(() -> {
            if (current.get() != attempt || attempt.following) return;
            try {
                host.registerReceiver(attempt.modeChange, new IntentFilter(LocationManager.MODE_CHANGED_ACTION));
            } catch (RuntimeException unavailable) {
                attempt.finish(-1, "unavailable");
                return;
            }
            attempt.following = true;
            if (!attempt.suspended) attempt.follow();
        });
    }

    boolean active(int slot, int token) {
        Attempt attempt = matching(slot, token);
        return attempt != null && attempt.active();
    }

    String takeLate(int slot, int token) {
        Attempt attempt = matching(slot, token);
        if (attempt == null || !attempt.frozen || attempt.consumed || !attempt.active()) return "";
        String result;
        synchronized (attempt.points) {
            long now = SystemClock.elapsedRealtimeNanos();
            if (!attempt.validWindow() || attempt.points.isEmpty()) return "";
            result = attempt.points.remove(0).json(now);
            attempt.consumed = true;
        }
        attempt.expireAtDeadline();
        return result;
    }

    // The bridge and UI queues can run on opposite sides of a cancellation.
    // Bind the work to this attempt even if a later page reuses the token.
    void sendLate(int slot, int token, Runnable send) {
        Attempt attempt = matching(slot, token);
        if (attempt == null || !attempt.consumed || !attempt.active()) return;
        host.runOnUiThread(() -> {
            if (host.onFixPage() && attempt.active()) send.run();
        });
    }

    void cancel() {
        Attempt attempt = current.get();
        if (attempt != null) attempt.finish(-1, "idle");
    }

    boolean requestingPermission() { return requesting; }
    boolean isResumed() { return resumed; }

    void radioDialog() {
        Attempt attempt = current.get();
        if (attempt == null || !attempt.sent() || attempt.radioLimit == 0) return;
        // Keep only this SOS's deadline and, if already available, its first
        // unread point. Detach the providers before Android can pause us.
        attempt.suspended = true;
        attempt.stopListening();
    }

    void pause(boolean radioPending) {
        resumed = false;
        Attempt attempt = current.get();
        if (attempt != null && !(requesting && waiting == attempt) &&
                !(radioPending && attempt.suspended)) attempt.finish(-1, "idle");
    }

    void stop() {
        // A permission sheet may pause us. Leaving the activity irrevocably
        // closes an SOS window, including a sheet awaiting its answer.
        Attempt attempt = current.get();
        if (attempt != null && attempt.token != 0) cancel();
    }

    void resume() { resumed = true; }

    void permissionResult() {
        requesting = false;
        // A refusal is final even if a BLE retry delays our return.
        if (waiting != null && !granted(COARSE) && !granted(FINE)) waiting.finish(-1, "denied");
    }

    void continueAfterDialog() {
        Attempt attempt = current.get();
        if (attempt == null) return;
        boolean suspended = attempt.suspended;
        attempt.suspended = false;
        if (waiting == attempt) {
            waiting = null;
            attempt.listen();
        } else if (suspended && attempt.following) attempt.follow();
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

    private final class Attempt {
        final int slot;
        final boolean manual;
        final long manualDeadline;
        volatile long deadline;
        volatile int token;
        long holdUntil, gestureDeadline;
        volatile long sentAt, radioLimit;
        volatile boolean following, frozen, consumed, suspended;
        final Handler timer = new Handler(Looper.getMainLooper());
        final ArrayList<Point> points = new ArrayList<>();
        final Runnable refresh = this::refresh;
        // An off event still ends this SOS if the switch is already back on
        // when Android delivers the broadcast. This contains no position.
        final BroadcastReceiver modeChange = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) {
                if (LocationManager.MODE_CHANGED_ACTION.equals(intent.getAction()) &&
                        !intent.getBooleanExtra(LocationManager.EXTRA_LOCATION_ENABLED, false))
                    finish(-1, "unavailable");
            }
        };
        volatile Providers providers;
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

        // Providers always use deadline. Only consent to retry the encrypted
        // frame survives the one-time read, measured from the original SOS.
        long expiresAt() { return consumed ? sentAt / 1_000_000L + WINDOW_MS : deadline; }

        boolean eligible() {
            if (current.get() != this) return false;
            if (SystemClock.elapsedRealtime() >= expiresAt()) finish(-1, "expired");
            else if (!resumed || !host.canPrepareFix(slot, sent()) || !host.onFixPage()) finish(-1, "unavailable");
            else return true;
            return false;
        }

        void expireAtDeadline() {
            timer.postDelayed(() -> {
                if (SystemClock.elapsedRealtime() >= expiresAt()) finish(-1, "expired");
            }, Math.max(0, expiresAt() - SystemClock.elapsedRealtime()));
        }

        boolean permissionValid() {
            if (permission == null) return true;
            if (!granted(permission)) {
                finish(-1, "denied");
                return false;
            }
            // Once Android may deliver precise points, losing that grant
            // invalidates this attempt even if approximate access remains.
            if (COARSE.equals(permission) && granted(FINE)) permission = FINE;
            return true;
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
            if (!eligible()) return;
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
            if (frozen || !eligible()) return;
            if (permission == null) permission = granted(FINE) ? FINE : COARSE;
            if (!permissionValid()) return;
            try {
                if (providers == null) {
                    providers = new Providers();
                    providers.start();
                } else providers.renew();
            } catch (RuntimeException unavailable) {
                finish(-1, "unavailable");
            }
        }

        boolean validWindow() {
            return current.get() == this && resumed && !suspended && SystemClock.elapsedRealtime() < expiresAt();
        }

        boolean active() {
            if (!following || !validWindow() || !host.canPrepareFix(slot, true) ||
                    permission == null || !permissionValid()) return false;
            if (frozen) {
                // Check the system switch only. No provider, cache or fix request.
                try {
                    if (host.getSystemService(LocationManager.class).isLocationEnabled()) return validWindow();
                } catch (RuntimeException unavailable) {}
                finish(-1, "unavailable");
                return false;
            }
            return validWindow();
        }

        boolean live() { return validWindow() && !frozen; }

        // All provider I/O, including registration and teardown, runs on one
        // queue. Invalidate its identity immediately on stop or a radio dialog.
        final class Providers extends HandlerThread {
            volatile Handler worker;
            final Runnable retry = () -> search(false);
            final Source[] sources = {
                    new Source(LocationManager.FUSED_PROVIDER), new Source(LocationManager.GPS_PROVIDER),
                    new Source(LocationManager.PASSIVE_PROVIDER), new Source(LocationManager.NETWORK_PROVIDER)
            };
            LocationManager manager;

            Providers() { super("SOS location"); }

            @Override protected void onLooperPrepared() {
                worker = new Handler(getLooper());
                if (this != providers) quit();
                else search(true);
            }

            boolean active() { return this == providers && live(); }

            // A running request can supply an early fix while the page seals
            // the SOS. Only follow() can start new work after transmission.
            boolean canRequest() { return active() && (!sent() || following); }

            void renew() {
                // While starting, onLooperPrepared will see the new deadline.
                if (worker == null) return;
                worker.post(() -> {
                    worker.removeCallbacks(retry);
                    search(true);
                });
            }

            boolean enabled() {
                if (!active() || !permissionValid()) return false;
                try {
                    if (manager == null) manager = host.getSystemService(LocationManager.class);
                    if (manager != null && manager.isLocationEnabled()) return true;
                } catch (RuntimeException ignored) {}
                if (active()) finish(-1, "unavailable");
                return false;
            }

            void search(boolean renew) {
                if (!canRequest() || !enabled()) return;
                if (renew || "preparing".equals(state)) {
                    // Read even a provider whose subscription is unavailable.
                    for (Source source : sources) {
                        if (!canRequest()) return;
                        try {
                            deliver(manager.getLastKnownLocation(source.name), this::active);
                        } catch (RuntimeException ignored) {}
                    }
                    for (Source source : sources) {
                        if (!canRequest()) return;
                        source.subscribe(renew);
                    }
                }
                if (active() && deadline - SystemClock.elapsedRealtime() > CACHE_RETRY_MS)
                    worker.postDelayed(retry, CACHE_RETRY_MS);
            }

            void deliver(Location location, BooleanSupplier valid) {
                if (offer(valid, location)) host.runOnUiThread(refresh);
            }

            void close() {
                if (worker == null) return;
                worker.post(() -> {
                    for (Source source : sources) source.stop();
                    quit();
                });
            }

            final class Source {
                final String name;
                volatile Updates updates;
                volatile Single single;
                long nextRepair, repairDelay = CACHE_RETRY_MS;

                Source(String name) { this.name = name; }

                void subscribe(boolean renew) {
                    long now = SystemClock.elapsedRealtime();
                    if (!renew && now < nextRepair) return;
                    boolean passive = LocationManager.PASSIVE_PROVIDER.equals(name);
                    boolean once = !passive && (renew || single == null || single.answered);
                    if (!once && !renew && updates != null) return;
                    // Retry only missing operations on the cache timer. A new
                    // outage has its own backoff, even near the SOS deadline.
                    if (renew) repairDelay = CACHE_RETRY_MS;
                    nextRepair = now + repairDelay;
                    if (sent() || manual) repairDelay = Math.min(8 * CACHE_RETRY_MS, 2 * repairDelay);
                    try {
                        if (!manager.isProviderEnabled(name)) {
                            stop();
                            return;
                        }
                    } catch (RuntimeException unavailable) { return; }
                    if (once && canRequest()) {
                        cancelSingle();
                        try {
                            long remaining = deadline - SystemClock.elapsedRealtime();
                            LocationRequest request = new LocationRequest.Builder(0)
                                    .setQuality(FINE.equals(permission) ? LocationRequest.QUALITY_HIGH_ACCURACY
                                            : LocationRequest.QUALITY_BALANCED_POWER_ACCURACY)
                                    .setDurationMillis(sent() ? remaining : Math.min(HOLD_MS, remaining)).build();
                            Single next = new Single();
                            single = next;
                            manager.getCurrentLocation(name, request, next.signal, Runnable::run, next::receive);
                        } catch (RuntimeException unavailable) { cancelSingle(); }
                    }
                    if (!canRequest() || (!renew && updates != null)) return;
                    try {
                        long interval = passive ? LocationRequest.PASSIVE_INTERVAL : UPDATE_MS;
                        LocationRequest request = new LocationRequest.Builder(interval).setMinUpdateIntervalMillis(0)
                                .setDurationMillis(deadline - SystemClock.elapsedRealtime()).build();
                        if (updates == null) updates = new Updates();
                        manager.requestLocationUpdates(name, request, Runnable::run, updates);
                    } catch (RuntimeException unavailable) { removeUpdates(); }
                }

                final class Single {
                    final CancellationSignal signal = new CancellationSignal();
                    volatile boolean answered;

                    void receive(Location point) {
                        if (this != single || answered) return;
                        deliver(point, () -> {
                            Updates stream = updates;
                            return active() && this == single && (stream == null || !stream.disabled);
                        });
                        answered = true;
                    }
                }

                final class Updates implements LocationListener {
                    volatile boolean disabled;

                    @Override public void onLocationChanged(Location location) {
                        deliver(location, () -> active() && this == updates && !disabled);
                    }

                    @Override public void onProviderDisabled(String provider) {
                        if (this != updates || !active()) return;
                        disabled = true;
                        worker.post(() -> {
                            if (this != updates || !enabled()) return;
                            stop();
                            nextRepair = 0;
                            repairDelay = CACHE_RETRY_MS;
                        });
                    }
                }

                void cancelSingle() {
                    Single old = single;
                    single = null;
                    if (old != null) {
                        try { old.signal.cancel(); } catch (RuntimeException ignored) {}
                    }
                }

                void removeUpdates() {
                    Updates old = updates;
                    updates = null;
                    if (old != null) {
                        try { manager.removeUpdates(old); } catch (RuntimeException ignored) {}
                    }
                }

                void stop() {
                    cancelSingle();
                    removeUpdates();
                }
            }
        }

        // Called from Android's delivery thread, the cache reader or setup.
        // Never hold the points lock while calling Android services or the page.
        boolean offer(BooleanSupplier valid, Location location) {
            if (!valid.getAsBoolean() || location == null || location.isMock() ||
                    !location.hasAccuracy() || !permissionValid()) return false;
            Point next = new Point(location);
            synchronized (points) {
                long now = SystemClock.elapsedRealtimeNanos();
                if (!valid.getAsBoolean() || !next.valid(now)) return false;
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
            if (suspended || (!frozen && providers == null) || !eligible()) return;
            if (frozen) {
                if (!permissionValid()) return;
                stopListening();
                if (following && !consumed) report("ready");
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
            Providers previous = providers;
            providers = null;
            timer.removeCallbacks(refresh);
            if (previous != null) previous.close();
        }

        String finish(int requested, String result) {
            long now;
            Point point;
            synchronized (points) {
                if ("expired".equals(result) && SystemClock.elapsedRealtime() < expiresAt()) return "";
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
                if (following) {
                    // A queued cleanup can run after Android released the activity.
                    try { host.unregisterReceiver(modeChange); } catch (IllegalArgumentException removed) {}
                }
                stopListening();
                if (sent()) host.sosFixStatus(slot, token, result);
                else if (manual && current.get() == null) host.fixStatus(slot, result);
            });
        }
    }
}
