package ro.voost.lab.route;

import android.Manifest;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import java.util.ArrayList;
import java.util.UUID;

/** One process, one main looper. Neither a saved Activity nor a delivered Intent owns a plan. */
public final class RelayService extends Service {
    private static final String CHANNEL = "relay";
    private static final int NOTICE = 1;
    private static RelayService active;
    private static Plan requested;
    private static String ticket;
    private static String idle = "Oprit";

    private final Handler main = new Handler(Looper.getMainLooper());
    private Relay relay;
    private PowerManager.WakeLock cpu;
    private PendingIntent stopAction;
    private boolean listening;
    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (relay != null) relay.screen(Intent.ACTION_SCREEN_ON.equals(intent.getAction()));
        }
    };

    static boolean unlocked(Context context) {
        return context.getSystemService(PowerManager.class).isInteractive()
                && !context.getSystemService(KeyguardManager.class).isKeyguardLocked();
    }

    static String[] missing(Context context, Plan plan) {
        ArrayList<String> names = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 33) names.add(Manifest.permission.POST_NOTIFICATIONS);
        if (Build.VERSION.SDK_INT >= 31) {
            names.add(Manifest.permission.BLUETOOTH_CONNECT);
            names.add(Manifest.permission.BLUETOOTH_ADVERTISE);
            if (!plan.end) names.add(Manifest.permission.BLUETOOTH_SCAN);
        } else if (!plan.end) names.add(Manifest.permission.ACCESS_FINE_LOCATION);
        names.removeIf(name -> context.checkSelfPermission(name) == PackageManager.PERMISSION_GRANTED);
        return names.toArray(new String[0]);
    }

    private static String unavailable(Context context, Plan plan) {
        if (missing(context, plan).length != 0) return "PERMISSION";
        NotificationManager notices = context.getSystemService(NotificationManager.class);
        if (!notices.areNotificationsEnabled()) return "NOTIFICATIONS";
        if (Build.VERSION.SDK_INT >= 26) {
            notices.createNotificationChannel(new NotificationChannel(CHANNEL, "Releu BLE de exercițiu",
                    NotificationManager.IMPORTANCE_LOW));
            NotificationChannel channel = notices.getNotificationChannel(CHANNEL);
            if (channel == null || channel.getImportance() == NotificationManager.IMPORTANCE_NONE)
                return "NOTIFICATIONS";
        }
        BluetoothManager manager = context.getSystemService(BluetoothManager.class);
        BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
        return adapter == null || !adapter.isEnabled() ? "BLUETOOTH" : null;
    }

    static Relay current() { return active == null ? null : active.relay; }
    static Plan plan() { return active == null ? requested : active.relay.plan; }
    static String idleText() { return idle; }
    static String status() { return active != null ? "ACTIVE" : requested != null ? "STARTING" : "STOPPED"; }

    private static void changed() {
        if (Control.foreground != null) Control.foreground.refresh();
    }

    static String reject(String reason) {
        switch (reason) {
            case "BLUETOOTH": idle = "Oprit · verifică Bluetooth și pornește din nou."; break;
            case "NOTIFICATIONS": idle = "Oprit · notificările releului sunt dezactivate."; break;
            case "PERMISSION": idle = "Oprit · lipsesc permisiuni pentru releu sau notificări."; break;
            case "NO_UI": idle = "Oprit · deblochează ecranul și pornește din nou."; break;
            default: idle = "Oprit · Android nu a putut porni releul.";
        }
        changed();
        return reason;
    }

    static String request(MainActivity activity, Plan plan) {
        if (plan() != null) return "BUSY";
        if (activity != Control.foreground || !unlocked(activity)) return reject("NO_UI");
        try {
            String problem = unavailable(activity, plan);
            if (problem != null) return reject(problem);
            // Only a freshly authorized request in this process can consume this ticket.
            ticket = UUID.randomUUID().toString();
            requested = plan;
            Intent start = new Intent(activity, RelayService.class).setAction(ticket);
            if ((Build.VERSION.SDK_INT >= 26 ? activity.startForegroundService(start)
                    : activity.startService(start)) == null) throw new IllegalStateException();
        } catch (RuntimeException denied) {
            requested = null;
            ticket = null;
            return reject("FAILED");
        }
        changed();
        return "STARTED";
    }

    static String stop() {
        requested = null;
        ticket = null;
        idle = "Oprit";
        if (active != null) {
            RelayService service = active;
            service.close();
            service.stopSelf();
        }
        changed();
        return "STOPPED";
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (active != null) return START_NOT_STICKY;
        if (requested == null || intent == null || !ticket.equals(intent.getAction())) {
            stopSelfResult(startId);
            return START_NOT_STICKY;
        }
        Plan plan = requested;
        requested = null;
        ticket = null;
        try {
            String problem = unlocked(this) ? unavailable(this, plan) : "NO_UI";
            if (problem != null) {
                stopSelfResult(startId);
                reject(problem);
                return START_NOT_STICKY;
            }
            startForeground(NOTICE, notification());
            cpu = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,
                    "VoostLab:Relay");
            cpu.acquire();
            IntentFilter filter = new IntentFilter(Intent.ACTION_SCREEN_OFF);
            filter.addAction(Intent.ACTION_SCREEN_ON);
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, filter, Context.RECEIVER_NOT_EXPORTED);
            else registerReceiver(screen, filter);
            listening = true;
            relay = new Relay(this, plan, main, RelayService::changed);
            active = this;
            relay.start();
            changed();
        } catch (RuntimeException failure) {
            close();
            stopSelfResult(startId);
            reject("FAILED");
        }
        return START_NOT_STICKY;
    }

    @SuppressWarnings("deprecation")
    private Notification notification() {
        Intent open = new Intent(this, MainActivity.class);
        stopAction = PendingIntent.getBroadcast(this, 0, new Intent(this, Stop.class),
                PendingIntent.FLAG_CANCEL_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        if (Build.VERSION.SDK_INT >= 31)
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return builder.setSmallIcon(android.R.drawable.stat_sys_data_bluetooth)
                .setContentTitle("EXERCIȚIU · Releu BLE activ")
                .setContentText("Releul continuă și cu ecranul stins.")
                .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE))
                .setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(true)
                .addAction(android.R.drawable.ic_delete, "Oprește releul", stopAction).build();
    }

    public static final class Stop extends BroadcastReceiver {
        @Override public void onReceive(Context context, Intent intent) { stop(); }
    }

    private void close() {
        if (active == this) active = null;
        if (listening) unregisterReceiver(screen);
        listening = false;
        if (relay != null) relay.stop();
        relay = null;
        if (cpu != null && cpu.isHeld()) cpu.release();
        cpu = null;
        if (stopAction != null) stopAction.cancel();
        stopAction = null;
        stopForeground(STOP_FOREGROUND_REMOVE);
    }

    @Override public void onDestroy() {
        if (active == this) {
            close();
            idle = "Oprit";
            changed();
        }
        super.onDestroy();
    }
}
