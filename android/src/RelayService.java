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

import java.io.IOException;

// The relay owns only the two transports. It never needs a WebView, code or location.
// Lifecycle and routing decisions run on the main thread. Both I/O adapters are async.
public final class RelayService extends Service {
    private static final String CHANNEL = "voost-relay";
    private static final String STOP = "ro.voost.mesh.stop";
    private static final String ENABLED = "enabled";
    private static final String ENDPOINT = "origin";
    interface Observer {
        void relay(boolean enabled, int mask, int count, String state);
        void route(String state);
    }
    private static Observer observer;
    private static RelayService current;
    private final Handler main = new Handler(android.os.Looper.getMainLooper());
    private BleRelay radio;
    private NetworkRoute network;
    private String origin = "";
    private int connected;
    private int processed;
    private String state = "dial";
    private int networkGeneration;

    private static SharedPreferences settings(Context context) {
        return context.getSharedPreferences(CHANNEL, MODE_PRIVATE);
    }

    static boolean enabled(Context context) {
        return settings(context).getBoolean(ENABLED, false);
    }

    static void listen(Observer target) {
        observer = target;
        if (current != null) current.report();
    }

    static void detach(Observer target) {
        if (observer == target) observer = null;
    }

    static void configure(Context context, boolean enable, String endpoint) {
        String origin = NetworkRoute.valid(endpoint) ? endpoint : "";
        settings(context).edit().putBoolean(ENABLED, enable)
                .putString(ENDPOINT, enable ? origin : "").apply();
        Intent intent = new Intent(context, RelayService.class);
        if (!enable) {
            context.stopService(intent);
            if (observer != null) observer.relay(false, 0, 0, "disabled");
            return;
        }
        try {
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent);
            else context.startService(intent);
        } catch (IllegalStateException | SecurityException unavailable) {
            settings(context).edit().clear().apply();
            if (observer != null) observer.relay(false, 0, 0, "permission");
        }
    }

    @SuppressWarnings("deprecation")
    private Notification notice() {
        Intent home = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Intent stop = new Intent(this, RelayService.class).setAction(STOP);
        int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager.class).createNotificationChannel(
                    new NotificationChannel(CHANNEL, "Releu de exercițiu", NotificationManager.IMPORTANCE_LOW));
            builder = new Notification.Builder(this, CHANNEL);
        } else builder = new Notification.Builder(this);
        return builder.setSmallIcon(android.R.drawable.stat_notify_sync)
                .setContentTitle("Voost · Exercițiu")
                .setContentText("Releul încearcă să transmită mesaje criptate prin Bluetooth.")
                .setContentIntent(PendingIntent.getActivity(this, 0, home, flags))
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Oprește releul",
                        PendingIntent.getService(this, 1, stop, flags))
                .setOnlyAlertOnce(true).setOngoing(true).build();
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if ((intent != null && STOP.equals(intent.getAction())) || !enabled(this)) {
            settings(this).edit().clear().apply();
            stopSelf();
            return START_NOT_STICKY;
        }
        current = this;
        try {
            startForeground(23, notice());
        } catch (SecurityException unavailable) {
            settings(this).edit().clear().apply();
            if (observer != null) observer.relay(false, 0, 0, "permission");
            stopSelf();
            return START_NOT_STICKY;
        }
        updateRoute(settings(this).getString(ENDPOINT, ""));
        if (radio == null) {
            radio = new BleRelay(this, new BleRelay.Events() {
                @Override public void incoming(int port, Frame frame) {
                    main.post(() -> forward(port, frame));
                }

                @Override public void status(int mask, String value) {
                    main.post(() -> {
                        if (current != RelayService.this) return;
                        connected = mask;
                        state = value;
                        report();
                    });
                }
            });
            radio.start();
        }
        report();
        return START_STICKY;
    }

    private void updateRoute(String next) {
        if (origin.equals(next)) return;
        int generation = ++networkGeneration;
        origin = next;
        if (network != null) network.close();
        network = !NetworkRoute.valid(next) ? null : new NetworkRoute(next, new NetworkRoute.Listener() {
            @Override public void reply(int slot, String packet) {
                main.post(() -> {
                    if (generation != networkGeneration || radio == null || !enabled(RelayService.this)) return;
                    try {
                        if (radio.send(slot, Frame.data(slot, packet))) {
                            processed++;
                            report();
                        }
                    } catch (IOException ignored) {}
                });
            }

            @Override public void status(String value) {
                main.post(() -> {
                    if (generation == networkGeneration && observer != null) observer.route(value);
                });
            }
        });
    }

    private void forward(int port, Frame frame) {
        if (radio == null || !enabled(this)) return;
        try {
            int destination = frame.destination(port);
            radio.send(destination, frame);
            if (network != null && destination == Frame.DESK) network.send(frame.slot, frame.packet);
            processed++;
            report();
        } catch (IOException ignored) {}
    }

    private void report() {
        if (observer != null && enabled(this)) observer.relay(true, connected, processed, state);
    }

    @Override public void onDestroy() {
        if (current == this) current = null;
        networkGeneration++;
        if (network != null) network.close();
        if (radio != null) radio.close();
        radio = null;
        main.removeCallbacksAndMessages(null);
        if (observer != null && !enabled(this)) observer.relay(false, 0, 0, "disabled");
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
