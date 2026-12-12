package ro.voost.hub;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;

public final class HubService extends Service implements Hotspot.Listener {
    static final String START = "ro.voost.hub.START";
    static final String STOP = "ro.voost.hub.STOP";
    private static final String EXPIRE = "ro.voost.hub.EXPIRE";
    private static final String CHANNEL = "diagnostic";

    // Activitatea și serviciul citesc și schimbă aceste valori doar pe firul principal.
    static long deadline;
    static String message = "Diagnostic oprit";
    static String[] tablets;

    // Același fir primește inclusiv răspunsurile întârziate ale unei cereri anulate.
    private static Handler worker;
    private static Handler worker() {
        if (worker == null) {
            HandlerThread thread = new HandlerThread("Voost Wi-Fi");
            thread.start();
            worker = new Handler(thread.getLooper());
        }
        return worker;
    }

    private Hotspot session;
    private PowerManager.WakeLock cpu;
    private PendingIntent alarm;
    private boolean stopping;

    @Override public IBinder onBind(Intent intent) {
        return null;
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (session == null) {
            if (START.equals(action)) begin();
            else stopSelf();
        } else if (STOP.equals(action) || (EXPIRE.equals(action) && SystemClock.elapsedRealtime() >= deadline)) {
            if (!stopping) {
                stopping = true;
                tablets = null;
                message = "Se oprește diagnosticul…";
                session.cancel(STOP.equals(action) ? Hotspot.STOPPED : Hotspot.EXPIRED);
            }
        }
        return START_NOT_STICKY;
    }

    private void begin() {
        try {
            NotificationManager manager = getSystemService(NotificationManager.class);
            manager.createNotificationChannel(new NotificationChannel(CHANNEL,
                    "Diagnostic în desfășurare", NotificationManager.IMPORTANCE_LOW));
            startForeground(1, notification());
            if (!manager.areNotificationsEnabled()
                    || manager.getNotificationChannel(CHANNEL).getImportance() == NotificationManager.IMPORTANCE_NONE) {
                finish("Permite notificările de diagnostic pentru a putea opri proba din notificare.");
                return;
            }

            deadline = SystemClock.elapsedRealtime() + Hotspot.DURATION;
            message = "Se pornește rețeaua locală…";
            stopping = false;
            cpu = getSystemService(PowerManager.class).newWakeLock(
                    PowerManager.PARTIAL_WAKE_LOCK, "Voost:Diagnostic");
            cpu.setReferenceCounted(false);
            cpu.acquire(Hotspot.DURATION);
            // Rezervă pentru suspendarea procesorului. Verificarea uzuală este în Hotspot.
            alarm = command(EXPIRE);
            getSystemService(AlarmManager.class).setAndAllowWhileIdle(
                    AlarmManager.ELAPSED_REALTIME_WAKEUP, deadline, alarm);
            session = new Hotspot(getApplicationContext(), worker(), deadline, this);
            session.start();
        } catch (RuntimeException e) {
            finish("Android nu a permis pornirea serviciului. Verifică permisiunile și încearcă din nou.");
        }
    }

    private PendingIntent command(String action) {
        return PendingIntent.getService(this, 0, new Intent(this, HubService.class).setAction(action),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_CANCEL_CURRENT);
    }

    private Notification notification() {
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class),
                PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_menu_share)
                .setContentTitle("EXERCIȚIU · Voost · Diagnostic")
                .setContentText("Rețea locală fără internet · Oprire automată după 90 min")
                .setContentIntent(open)
                .setOngoing(true)
                .setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
                .addAction(new Notification.Action.Builder(null, "Oprește", command(STOP)).build())
                .build();
    }

    @Override public void updated(Hotspot source, String[] states) {
        getMainExecutor().execute(() -> {
            if (session != source || stopping) return;
            message = "Rețea locală activă";
            tablets = states;
        });
    }

    @Override public void ended(Hotspot source, String reason) {
        getMainExecutor().execute(() -> {
            if (session == source) finish(reason);
        });
    }

    private void finish(String reason) {
        session = null;
        message = reason;
        release();
        stopSelf();
    }

    private void release() {
        tablets = null;
        deadline = 0;
        if (alarm != null) {
            getSystemService(AlarmManager.class).cancel(alarm);
            alarm = null;
        }
        if (cpu != null && cpu.isHeld()) cpu.release();
        cpu = null;
        stopForeground(STOP_FOREGROUND_REMOVE);
    }

    @Override public void onDestroy() {
        if (session != null) {
            session.cancel(Hotspot.STOPPED);
            session = null;
            message = Hotspot.STOPPED;
            release();
        }
        super.onDestroy();
    }
}
