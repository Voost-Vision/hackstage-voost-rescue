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
        local = new BleRelay(this, new BleRelay.Events() {
            @Override public void trace(String event, String code, Frame frame) {
                log.record("in", event, code, -1, frame);
            }
            @Override public void incoming(int port, Frame frame) {
                main.post(() -> {
                    if (!active(run)) return;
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
                    report();
                });
            }
            @Override public void status(int mask, String value) {
                log.record("in", "status", value, -1, null);
                main.post(() -> { if (active(run)) { lower = value; report(); } });
            }
        }, LEVELS[position - 1]);
        if (position < size) {
            lower = "pending";
            next = new Central(this, LEVELS[position], new Radio.Events() {
                @Override public void trace(String event, String code, Frame frame) {
                    log.record("out", event, code, -1, frame);
                }
                @Override public void status(int mask, int count, String value) {
                    log.record("out", "status", value, -1, null);
                    main.post(() -> {
                        if (!active(run)) return;
                        upper = value;
                        if ("ready".equals(value)) local.start();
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
        else local.start();
        report();
        return START_STICKY;
    }

    private boolean active(int run) {
        return generation == run && local != null && current == this && settings(this).getBoolean("active", false);
    }

    private void receive(int run, int port, int slot, String packet) {
        main.post(() -> {
            if (!active(run)) return;
            try {
                Frame frame = Frame.data(slot, packet);
                journal.record(network == null ? "out" : "net", "reply", "ok", port, frame);
                deliver(port, frame);
                report();
            } catch (IOException ignored) {}
        });
    }

    private void deliver(int destination, Frame frame) {
        // Queue acceptance is not evidence that the peer received a frame.
        if (local.send(destination, frame)) {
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
        if (local != null) local.close();
        next = null;
        network = null;
        local = null;
        main.removeCallbacksAndMessages(null);
    }

    @Override public void onDestroy() {
        if (current == this) current = null;
        closeLinks();
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent intent) { return null; }
}
