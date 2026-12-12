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
import java.io.IOException;
import java.util.UUID;

// A directed chain for an exercise. No participant keys, coordinates or WebView.
public final class ChainService extends Service {
    private static final String CHANNEL = "voost-chain";
    private static final String STOP = "ro.voost.chain.stop";
    static final String USB = "http://127.0.0.1:18787";
    private static final UUID[] LEVELS = {
        UUID.fromString("63c31e00-0b15-4f20-99e9-2b473c4e6300"),
        UUID.fromString("63c31e12-0b15-4f20-99e9-2b473c4e6300"),
        UUID.fromString("63c31e13-0b15-4f20-99e9-2b473c4e6300")
    };
    interface Observer {
        void report(boolean enabled, int position, int size, String origin, String lower, String upper, int received, int returned);
    }
    private static Observer observer;
    private static ChainService current;
    private final Handler main = new Handler(Looper.getMainLooper());
    private int position, size, received, returned, generation;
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
        settings(context).edit().putInt("position", position).putInt("size", size)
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
            .setContentTitle("Voost · EXERCIȚIU · Releu " + position + " din " + size)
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
        TraceLog log = journal = new TraceLog(this, position, size, position < size ? "hop" :
            origin.isEmpty() ? "loop" : USB.equals(origin) ? "usb" : "ip");
        if (position < size) {
            lower = "pending";
            beginRecovery();
            next = new Central(this, LEVELS[position], new Radio.Events() {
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
                            endRecovery();
                            startEntrance(run, log);
                        } else {
                            dbm = 0;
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
            });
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
        local = new BleRelay(this, new BleRelay.Events() {
            @Override public void trace(String event, String code, Frame frame) {
                if (ticket == entrance) log.record("in", event, code, -1, frame);
            }
            @Override public void incoming(int port, Frame frame) {
                main.post(() -> {
                    if (!active(run) || ticket != entrance) return;
                    received++;
                    log.record("in", "receive", "ok", port, frame);
                    if (next != null) {
                        log.record("out", "send", "offer", port, frame);
                        next.send(port, frame.slot, frame.packet);
                    } else if (network != null) {
                        if (port == frame.slot) {
                            log.record("net", "send", "offer", port, frame);
                            network.send(frame.slot, frame.packet);
                        } else log.record("net", "drop", "wrong_port", port, frame);
                    } else {
                        // Only the very last node can loop the data back to the measuring phone.
                        try { deliver(frame.destination(port), frame); } catch (IOException ignored) {}
                    }
                    refreshCounters();
                });
            }
            @Override public void status(int mask, String value) {
                main.post(() -> {
                    if (!active(run) || ticket != entrance || lower.equals(value)) return;
                    log.record("in", "status", value, -1, null);
                    lower = value;
                    report();
                });
            }
        }, LEVELS[position - 1]);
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
            if (!active(run)) return;
            try {
                Frame frame = Frame.data(slot, packet);
                journal.record(network == null ? "out" : "net", "reply", "ok", port, frame);
                deliver(port, frame);
                refreshCounters();
            } catch (IOException ignored) {}
        });
    }

    private void deliver(int destination, Frame frame) {
        // Queue acceptance is not evidence that the peer received a frame.
        if (local != null && local.send(destination, frame)) {
            returned++;
            journal.record("in", "return", "queued", destination, frame);
        } else journal.record("in", "drop", "no_peer_or_full", destination, frame);
    }

    private void report() {
        if (observer != null) observer.report(settings(this).getBoolean("active", false),
            position, size, origin, lower, upper, received, returned);
    }

    private void closeLinks() {
        generation++;
        if (journal != null) journal.record("app", "stop", "service", -1, null);
        journal = null;
        if (next != null) next.close();
        if (network != null) network.close();
        closeEntrance();
        endRecovery();
        dbm = 0;
        refreshPending = false;
        next = null;
        network = null;
        main.removeCallbacksAndMessages(null);
    }

    @Override public void onDestroy() {
        if (current == this) current = null;
        closeLinks();
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent intent) { return null; }
}
