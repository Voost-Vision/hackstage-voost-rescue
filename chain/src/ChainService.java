package ro.voost.mesh;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import java.io.IOException;
import java.util.UUID;
import java.nio.ByteBuffer;
import java.security.SecureRandom;

// Fixed measurement chain or an exercise tree rooted at an echo or a separate desk.
public final class ChainService extends Service {
    private static final String CHANNEL = "voost-chain";
    private static final String STOP = "ro.voost.chain.stop";
    static final String USB = "http://127.0.0.1:18787";
    static final int FIXED = 0, FIND_ECHO = 1, FIND_DESK = 2, ROOT = 3, ROOT_BLE = 4, VIA_RELAY = 5;
    private static final UUID[] LEVELS = {
        UUID.fromString("63c31e00-0b15-4f20-99e9-2b473c4e6300"),
        UUID.fromString("63c31e12-0b15-4f20-99e9-2b473c4e6300"),
        UUID.fromString("63c31e13-0b15-4f20-99e9-2b473c4e6300")
    };
    interface Observer {
        void report(boolean enabled, int position, int size, String origin, String lower, String upper, int received, int returned);
        default void traffic(int label, boolean reply) {}
    }
    // Only the supervised T1 screen can supply an action, once per running
    // service. The ordinary builds have no control for granting this permission.
    interface Restart {
        boolean begin(java.util.function.BooleanSupplier stillQuiet, Runnable restored, Runnable failed);
    }

    static boolean deskVerified() {
        DeskWatch watch = current == null ? null : current.desk;
        return watch != null && watch.periodic && !watch.stale;
    }

    static int restartState() {
        DeskWatch watch = current == null ? null : current.desk;
        if (watch == null) return 0;
        return watch.failed ? 3 : watch.used ? 2 : watch.permission != null ? 1 : 0;
    }

    static boolean allowRestart(Restart action) {
        ChainService s = current;
        if (s == null || s.desk == null || s.route != ROOT_BLE || s.position != 1
                || s.desk.used || Build.VERSION.SDK_INT != 25 || !s.active(s.generation)) return false;
        s.desk.permission = action;
        s.desk.clearChecks();
        s.report();
        return true;
    }

    // Scan results and the GATT registration can both outlive a dead link.
    // Learn the Mac's regular probes first. A silent legacy Mac, an absent
    // operator or a delayed inspection alone is never permission to cycle.
    private final class DeskWatch {
        static final long SILENT_MS = 30000L, BETWEEN_MS = 10000L;
        private final boolean dedicated = position == 1 && T1Recovery.available(ChainService.this);
        private long registration = -1, contact = -1, checkedAt = -1, inspectedTraffic;
        private int intervals, checks;
        private boolean registered, periodic, stale, used, failed;
        private Restart permission;
        // Binder callbacks update this before fragments reach the worker.
        private final java.util.concurrent.atomic.AtomicLong traffic = new java.util.concurrent.atomic.AtomicLong();

        void traffic() {
            traffic.set(SystemClock.elapsedRealtime());
        }

        void clearChecks() {
            checks = 0;
            checkedAt = -1;
        }

        void state(boolean ready, String state) {
            if ("disabled".equals(state) || "permission".equals(state) || "unsupported".equals(state))
                permission = null;
            if (ready == registered) return;
            registered = ready;
            registration = -1;
            intervals = 0;
            periodic = stale = false;
            contact = ready ? SystemClock.elapsedRealtime() : -1;
            clearChecks();
        }

        void verified(long now, boolean probe) {
            if (!registered) return;
            boolean firstProof = !periodic;
            if (probe) {
                long gap = now - registration;
                intervals = registration >= 0 && gap >= 7500 && gap <= 18000 ? intervals + 1 : 0;
                registration = now;
                periodic |= intervals >= 2;
            }
            contact = now;
            clearChecks();
            if (stale) {
                stale = false;
                journal.record("app", "status", "desk_ready", -1, null);
                report();
            } else if (firstProof && periodic) report();
        }

        void inspect(long now, boolean presentAndIdle) {
            if (!registered || contact < 0 || now - contact < SILENT_MS) return;
            if (!stale) {
                stale = true;
                journal.record("app", "status", "desk_stale", -1, null);
                report();
            }
            long last = traffic.get();
            boolean counted = checks > 0;
            if (last != inspectedTraffic || (checkedAt >= 0 && now - checkedAt > 15000)) clearChecks();
            inspectedTraffic = last;
            boolean restart = periodic && !used && permission != null;
            if ((!dedicated && !restart) || !presentAndIdle || now - last < SILENT_MS
                    || SystemClock.elapsedRealtime() - now > 2500) {
                clearChecks();
                if (counted) report();
                return;
            }
            if (checkedAt >= 0 && now - checkedAt < BETWEEN_MS) return;
            checkedAt = now;
            if (++checks < 3) {
                report();
                return;
            }
            if (traffic.get() != last || !active(generation) || route != ROOT_BLE || position != 1) {
                clearChecks();
                return;
            }
            if (!restart) {
                // A short-lived registration can disappear before the first
                // heartbeat. Silence warrants discovery, never a disconnect.
                checks = 0; // Keep checkedAt so the next series takes at least 30 s.
                final int ticket = entrance;
                if (local != null) local.renewDeskDiscovery(() -> ticket == entrance
                        && traffic.get() == last && SystemClock.elapsedRealtime() - now <= 2500);
                return;
            }
            Restart action = permission;
            permission = null;
            used = true;
            final int run = generation;
            Runnable reopen = () -> {
                if (desk == this && active(run) && local == null) startEntrance(run, journal);
            };
            Runnable failure = () -> {
                if (desk != this || !active(run)) return;
                failed = true;
                journal.record("app", "status", "desk_failed", -1, null);
                reopen.run();
                report();
            };
            boolean accepted;
            try {
                // Recheck after the adapter and system settings have been read.
                accepted = action.begin(() -> traffic.get() == last && desk == this && active(run)
                        && SystemClock.elapsedRealtime() - now <= 2500, reopen, failure);
            } catch (RuntimeException unavailable) { accepted = false; }
            if (!accepted) {
                failure.run();
                return;
            }
            // OFF and ON can both happen between two GATT snapshots. Never
            // reuse the old server or its registration after an accepted OFF.
            closeEntrance();
            state(false, "retry");
            lower = upper = "retry";
            journal.record("app", "status", "desk_cycle", -1, null);
            journal.record("app", "status", "desk_wait", -1, null);
            report();
        }

        String display() {
            if (!stale || !"ready".equals(upper)) return upper;
            if (!periodic || permission == null || checks == 0) return "stale";
            return checks == 1 ? "inspect1" : "inspect2";
        }
    }

    private DeskWatch desk;

    private static Observer observer;
    private static ChainService current;
    private final Handler main = new Handler(Looper.getMainLooper());
    private int position, size, received, returned, generation, route;
    private int self;
    private byte[] path;

    // These are random, in-memory markers for detecting loops during this run.
    // The local log number plays no part in discovery or registration.
    private static int freshMarker() {
        SecureRandom random = new SecureRandom();
        int marker;
        do { marker = random.nextInt(); } while (marker == 0);
        return marker;
    }

    private boolean bridge() {
        return route == FIXED ? position < size : route != ROOT && route != ROOT_BLE;
    }

    private boolean echo() {
        return route == FIND_ECHO || (route == ROOT && origin.isEmpty());
    }

    static int depth() {
        return current == null || current.path == null ? 0 : (current.path.length - 1) / 4;
    }

    private boolean validPath(byte[] candidate) {
        if (candidate == null || (route == VIA_RELAY && candidate.length != 13)
                || (candidate.length != 9 && candidate.length != 13)
                || candidate[0] != (echo() ? 0x71 : 0x72)) return false;
        ByteBuffer view = ByteBuffer.wrap(candidate);
        int root = view.getInt(1);
        int second = view.getInt(5);
        if (root == 0 || root == self || second == 0 || second == root) return false;
        return candidate.length == 9 ? second == self : second != self && view.getInt(9) == self;
    }
    private String lower = "dial", upper = "dial", origin = "";
    private BleRelay local;
    private Central next;
    private NetworkRoute network;
    private TraceLog journal;
    private volatile int entrance;
    private PowerManager.WakeLock recovery;
    private int dbm;
    private boolean refreshPending;
    private final Runnable refresh = () -> {
        refreshPending = false;
        report();
    };

    static int signal() { return current == null ? 0 : current.dbm; }

    // One bounded interval per initial search or actual loss. A retry alone
    // must not extend it when a tablet is absent for the whole exercise.
    private void beginRecovery() {
        if (Build.VERSION.SDK_INT > 25 || recovery != null) return;
        try {
            PowerManager power = getSystemService(PowerManager.class);
            if (power == null) return;
            recovery = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "voost:chain-recover");
            recovery.setReferenceCounted(false);
            recovery.acquire(45000L);
        } catch (RuntimeException unavailable) { recovery = null; }
    }

    private void endRecovery() {
        PowerManager.WakeLock lock = recovery;
        recovery = null;
        if (lock != null && lock.isHeld()) {
            try { lock.release(); } catch (RuntimeException expired) { /* Already released. */ }
        }
    }

    private void refreshCounters() {
        // UI Automator on the V2 needs an idle accessibility window. Keep
        // notifications about real connection changes immediate.
        if (observer != null && !refreshPending) {
            refreshPending = true;
            main.postDelayed(refresh, 2500);
        }
    }

    static SharedPreferences settings(Context context) {
        return context.getSharedPreferences(CHANNEL, MODE_PRIVATE);
    }

    static void listen(Observer target) {
        observer = target;
        if (current != null) current.report();
    }

    static boolean running() { return current != null; }

    static void detach(Observer target) {
        if (observer == target) observer = null;
    }

    static boolean configure(Context context, int position, int size, String origin) {
        if (position < 1 || size < position || size > LEVELS.length || origin == null
                || (!origin.isEmpty() && (position != size || !NetworkRoute.valid(origin)))) return false;
        return launch(context, position, size, origin, FIXED);
    }

    static boolean configureAuto(Context context, int label, int route, String origin) {
        if (label < 1 || label > 3 || route < FIND_ECHO || route > VIA_RELAY || origin == null
                || (!origin.isEmpty() && (route != ROOT || !NetworkRoute.valid(origin)))) return false;
        return launch(context, label, LEVELS.length, origin, route);
    }

    private static boolean launch(Context context, int position, int size, String origin, int route) {
        settings(context).edit().putInt("position", position).putInt("size", size).putInt("route", route)
            .putString("origin", origin).putBoolean("active", true).apply();
        Intent intent = new Intent(context, ChainService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent);
            else context.startService(intent);
            return true;
        } catch (IllegalStateException | SecurityException unavailable) {
            settings(context).edit().putBoolean("active", false).apply();
            return false;
        }
    }

    static void stop(Context context) {
        settings(context).edit().putBoolean("active", false).apply();
        if (current != null) current.report();
        context.stopService(new Intent(context, ChainService.class));
    }

    @SuppressWarnings("deprecation")
    private Notification notice() {
        Intent home = new Intent(this, ChainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Intent stop = new Intent(this, ChainService.class).setAction(STOP);
        int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL, "Lanț BLE", NotificationManager.IMPORTANCE_LOW));
            builder = new Notification.Builder(this, CHANNEL);
        } else builder = new Notification.Builder(this);
        return builder.setSmallIcon(android.R.drawable.stat_notify_sync)
            .setContentTitle("Voost · EXERCIȚIU · " + (route == FIXED ? "Releu " + position + " din " + size
                : bridge() ? "Releu automat" : "Capăt de traseu"))
            .setContentText("Transmite pachete criptate prin Bluetooth")
            .setContentIntent(PendingIntent.getActivity(this, 0, home, flags))
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Oprește",
                PendingIntent.getService(this, 1, stop, flags))
            .setOnlyAlertOnce(true).setOngoing(true).build();
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences p = settings(this);
        if ((intent != null && STOP.equals(intent.getAction())) || !p.getBoolean("active", false)) {
            stop(this);
            return START_NOT_STICKY;
        }
        closeLinks();
        current = this;
        position = p.getInt("position", 1);
        size = p.getInt("size", 1);
        origin = p.getString("origin", "");
        route = p.getInt("route", FIXED);
        if (route != FIXED) {
            self = freshMarker();
            if (!bridge()) path = ByteBuffer.allocate(5)
                .put((byte) (echo() ? 0x71 : 0x72)).putInt(self).array();
        }
        received = returned = 0;
        lower = upper = "dial";
        try {
            startForeground(29, notice());
        } catch (SecurityException unavailable) {
            lower = "permission";
            stop(this);
            return START_NOT_STICKY;
        }
        final int run = generation;
        String mode = bridge() ? "hop" : route == ROOT_BLE ? "ble"
                : origin.isEmpty() ? "loop" : USB.equals(origin) ? "usb" : "ip";
        TraceLog log = journal = new TraceLog(this, position, size, route == FIXED ? mode : "auto_" + mode);
        if (bridge()) {
            lower = "pending";
            beginRecovery();
            Radio.Events events = new Radio.Events() {
                @Override public void trace(String event, String code, Frame frame) {
                    log.record("out", event, code, -1, frame);
                }
                @Override public void signal(int value) {
                    if (value >= 0 || value < -127) return;
                    main.post(() -> {
                        if (!active(run) || !"ready".equals(upper)) return;
                        dbm = value;
                        log.record("out", "signal", "rssi_" + value, -1, null);
                        refreshCounters();
                    });
                }
                @Override public void status(int mask, int count, String value) {
                    log.record("out", "status", value, -1, null);
                    main.post(() -> {
                        if (!active(run)) return;
                        upper = value;
                        if ("ready".equals(value)) {
                            if (route != FIXED && path == null) {
                                upper = "retry";
                                report();
                                return;
                            }
                            endRecovery();
                            startEntrance(run, log);
                        } else {
                            dbm = 0;
                            path = null;
                            if (local != null) {
                                closeEntrance();
                                lower = "pending";
                                log.record("in", "status", lower, -1, null);
                                beginRecovery();
                            }
                            if ("permission".equals(value) || "disabled".equals(value)
                                    || "unsupported".equals(value)) endRecovery();
                        }
                        report();
                    });
                }
                @Override public void packet(int port, int slot, String packet) {
                    receive(run, port, slot, packet);
                }
            };
            if (route == FIXED) next = new Central(this, LEVELS[position], events);
            else next = new Central(this, LEVELS[0], events, self, echo(), announced -> {
                byte[] copy = announced == null ? null : announced.clone();
                main.post(() -> {
                    if (!active(run) || local != null) return;
                    path = validPath(copy) ? copy : null;
                    if (path != null) log.record("app", "route", "depth_" + depth(), -1, null);
                });
            });
        } else if (route == ROOT_BLE) {
            desk = new DeskWatch();
            upper = "listen";
            log.record("app", "status", "desk_wait", -1, null);
        } else if (!origin.isEmpty()) {
            upper = "wait";
            log.record("net", "status", upper, -1, null);
            network = new NetworkRoute(origin, new NetworkRoute.Listener() {
                @Override public void reply(int slot, String packet) { receive(run, slot, slot, packet); }
                @Override public void status(String value) {
                    log.record("net", "status", value, -1, null);
                    main.post(() -> { if (active(run)) { upper = value; report(); } });
                }
            });
        } else {
            upper = "loop";
            log.record("app", "status", upper, -1, null);
        }
        if (route == VIA_RELAY) next.requireDeskPath(2);
        if (next != null) next.start();
        else startEntrance(run, log);
        report();
        return START_STICKY;
    }

    // A disconnected downstream route withdraws this tablet's entrance.
    // On reconnection create a fresh GATT server. Its predecessor can still
    // deliver callbacks, so every entrance also owns a distinct generation.
    private void startEntrance(final int run, final TraceLog log) {
        if (local != null || !active(run)) return;
        final int ticket = ++entrance;
        final DeskWatch watch = desk;
        BleRelay.Events events = new BleRelay.Events() {
            @Override public void deskTraffic() {
                if (watch != null && ticket == entrance) watch.traffic();
            }
            @Override public void deskContact(boolean registration) {
                long now = SystemClock.elapsedRealtime();
                main.post(() -> {
                    if (watch != null && ticket == entrance && active(run)) watch.verified(now, registration);
                });
            }
            @Override public void deskInspection(boolean presentAndIdle) {
                long now = SystemClock.elapsedRealtime();
                main.post(() -> {
                    if (watch != null && ticket == entrance && active(run)) watch.inspect(now, presentAndIdle);
                });
            }
            @Override public void trace(String event, String code, Frame frame) {
                if (ticket == entrance) log.record("in", event, code, -1, frame);
            }
            @Override public void released(int slot) {
                main.post(() -> {
                    if (!active(run) || ticket != entrance || route == FIXED) return;
                    log.record("in", "release", "freed", -1, null);
                    if (next != null) next.releaseSlot(slot);
                });
            }
            @Override public void incoming(int port, Frame frame) {
                deskTraffic();
                main.post(() -> {
                    if (!active(run) || ticket != entrance) return;
                    received++;
                    log.record("in", route == ROOT_BLE && port == Frame.DESK ? "reply" : "receive", "ok", port, frame);
                    if (next != null) {
                        log.record("out", "send", "offer", port, frame);
                        next.send(port, frame.slot, frame.packet);
                    } else if (network != null) {
                        if (port == frame.slot) {
                            log.record("net", "send", "offer", port, frame);
                            network.send(frame.slot, frame.packet);
                        } else log.record("net", "drop", "wrong_port", port, frame);
                    } else {
                        // The last node serves a separate Bluetooth desk or the local measurement loop.
                        try { deliver(frame.destination(port), frame); } catch (IOException ignored) {}
                    }
                    if (observer != null) observer.traffic(position, port == Frame.DESK);
                    refreshCounters();
                });
            }
            @Override public void status(int mask, String value) {
                main.post(() -> {
                    if (!active(run) || ticket != entrance) return;
                    String input = value;
                    if (route == ROOT_BLE) {
                        boolean deskReady = (mask & (1 << Frame.DESK)) != 0;
                        watch.state(deskReady, value);
                        String state = deskReady ? "ready" : "ready".equals(value) ? "listen" : value;
                        if (!upper.equals(state)) log.record("app", "status", deskReady ? "desk_ready" : "desk_wait", -1, null);
                        upper = state;
                        if ("ready".equals(value) && (mask & 3) == 0) input = "listen";
                    } else if (lower.equals(value)) return;
                    if (!lower.equals(input)) log.record("in", "status", input, -1, null);
                    lower = input;
                    report();
                });
            }
        };
        local = route == FIXED ? new BleRelay(this, events, LEVELS[position - 1])
                : new BleRelay(this, events, LEVELS[0], path.clone(), route == ROOT_BLE);
        local.start();
    }

    private void closeEntrance() {
        ++entrance;
        if (local != null) local.close();
        local = null;
    }

    private boolean active(int run) {
        return generation == run && journal != null && current == this && settings(this).getBoolean("active", false);
    }

    private void receive(int run, int port, int slot, String packet) {
        main.post(() -> {
            if (!active(run) || local == null || (port != Frame.DESK && port != slot)) return;
            try {
                Frame frame = Frame.data(slot, packet);
                journal.record(network == null ? "out" : "net", "reply", "ok", port, frame);
                deliver(port, frame);
                if (observer != null) observer.traffic(position, port != Frame.DESK);
                refreshCounters();
            } catch (IOException ignored) {}
        });
    }

    private void deliver(int destination, Frame frame) {
        // Queue acceptance is not evidence that the peer received a frame.
        if (local != null && local.send(destination, frame)) {
            boolean toDesk = route == ROOT_BLE && destination == Frame.DESK;
            if (!toDesk) returned++;
            journal.record("in", toDesk ? "send" : "return", "queued", destination, frame);
        } else journal.record("in", "drop", "no_peer_or_full", destination, frame);
    }

    private void report() {
        if (observer != null) observer.report(settings(this).getBoolean("active", false),
            position, size, origin, lower, desk == null ? upper : desk.display(), received, returned);
    }

    private void closeLinks() {
        generation++;
        if (journal != null) journal.record("app", "stop", "service", -1, null);
        journal = null;
        desk = null;
        if (next != null) next.close();
        if (network != null) network.close();
        closeEntrance();
        endRecovery();
        dbm = 0;
        refreshPending = false;
        next = null;
        network = null;
        path = null;
        self = 0;
        main.removeCallbacksAndMessages(null);
    }

    @Override public void onDestroy() {
        if (current == this) current = null;
        closeLinks();
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent intent) { return null; }
}
