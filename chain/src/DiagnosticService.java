package ro.voost.mesh;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;

import java.io.IOException;
import java.net.Socket;
import java.security.GeneralSecurityException;
import ro.voost.diagnostic.Invitation;

// Optional log transport for dedicated Sunmi V2 test devices. It cannot change
// the relay, mutate the journal, or control another app.
@SuppressWarnings("deprecation")
public final class DiagnosticService extends Service {
    private static final String RUN = "run";
    private static final String STOP = "ro.voost.chain.logs.STOP";
    private static LogEnrollment enrollment;

    private static synchronized LogEnrollment registry(Context context) {
        if (enrollment == null) {
            Context app = context.getApplicationContext();
            enrollment = new LogEnrollment(() -> ChainService.settings(app).getInt("position", 0),
                    SystemClock::elapsedRealtime);
        }
        return enrollment;
    }

    static boolean supported() {
        return Build.VERSION.SDK_INT == 25 && "V2".equalsIgnoreCase(Build.MODEL)
                && "SUNMI".equalsIgnoreCase(Build.MANUFACTURER);
    }

    static String command(Context context, String op, String arg) throws GeneralSecurityException {
        if (!supported()) return "FAILED";
        LogEnrollment session = registry(context);
        int n = Invitation.node(arg);
        if ("request".equals(op) && n > 0) {
            String result = session.request(n);
            new Handler(Looper.getMainLooper()).postDelayed(session::expireRequest, Invitation.VALID_MS);
            return result;
        }
        if ("apply".equals(op)) return session.apply(arg, run -> {
            Intent intent = new Intent(context, DiagnosticService.class).putExtra(RUN, run);
            if (context.startService(intent) == null) throw new IllegalStateException();
        });
        if ("state".equals(op) && n > 0) return session.state(n);
        if ("stop".equals(op) && session.stop(n)) {
            context.stopService(new Intent(context, DiagnosticService.class));
            return "STOPPED";
        }
        return "FAILED";
    }

    static String display(Context context) {
        if (!supported()) return "";
        LogEnrollment session = registry(context);
        int node = session.activeLabel();
        if (node == 0) return "";
        String status;
        switch (session.state(node)) {
            case "CONNECTED": status = "conectat"; break;
            case "OFFLINE": status = "reconectare"; break;
            case "STARTING": status = "pornire"; break;
            default: status = "oprire"; break;
        }
        return "Diagnostic Wi-Fi · T" + node + " · " + status;
    }

    static void stopFromScreen(Context context) {
        LogEnrollment session = registry(context);
        if (session.stop(session.activeLabel()))
            context.stopService(new Intent(context, DiagnosticService.class));
    }

    private final Handler main = new Handler(Looper.getMainLooper());
    private PowerManager.WakeLock cpu;
    private WifiManager.WifiLock radio;
    private Thread task;
    private LogEnrollment.Job job;
    private volatile LogLink link;
    private final Runnable check = new Runnable() {
        @Override public void run() {
            if (job == null) return;
            if (!registry(DiagnosticService.this).valid(job)) finish(false);
            else main.postDelayed(this, Math.min(1000L, Math.max(1L, job.deadline - SystemClock.elapsedRealtime())));
        }
    };

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        int run = intent == null ? 0 : intent.getIntExtra(RUN, 0);
        if (!supported() || intent == null || STOP.equals(intent.getAction())) {
            if (job == null || job.run == run) finish(false);
            return START_NOT_STICKY;
        }
        LogEnrollment session = registry(this);
        if (job != null) {
            if (session.valid(job)) return START_NOT_STICKY;
            cleanup(false);
        }
        job = session.claim(run);
        if (job == null) {
            stopSelf(startId);
            return START_NOT_STICKY;
        }
        final LogEnrollment.Job active = job;
        try {
            if (!getSystemService(NotificationManager.class).areNotificationsEnabled())
                throw new IllegalStateException();
            startForeground(37, notification(active));
            cpu = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Voost:Logs");
            cpu.setReferenceCounted(false);
            cpu.acquire(Math.max(1, active.deadline - SystemClock.elapsedRealtime()));
            WifiManager wifi = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
            radio = wifi.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "Voost:Logs");
            radio.setReferenceCounted(false);
            radio.acquire();
            LocalWifi local = new LocalWifi(getApplicationContext());
            LogLink.Wifi adapter = new LogLink.Wifi() {
                @Override public void join(String name, String psk) throws IOException { local.join(name, psk); }
                @Override public Socket connect(int port) throws IOException { return local.connect(port); }
                @Override public void close() { local.close(); }
            };
            final LogLink transport = new LogLink(adapter, SystemClock::elapsedRealtime, Thread::sleep,
                    active.deadline, () -> session.valid(active), value -> session.update(active, value),
                    out -> TraceLog.export(getApplicationContext(), out));
            link = transport;
            task = new Thread(() -> {
                boolean failed = false;
                try { transport.serve(active.access); }
                catch (InterruptedException stopped) { Thread.currentThread().interrupt(); }
                catch (IOException | GeneralSecurityException | RuntimeException unavailable) { failed = true; }
                final boolean failure = failed;
                main.post(() -> { if (job == active) finish(failure); });
            }, "Voost - citire jurnal");
            task.start();
            main.post(check);
        } catch (RuntimeException unavailable) {
            finish(true);
        }
        return START_NOT_STICKY;
    }

    private Notification notification(LogEnrollment.Job job) {
        Intent show = new Intent(this, ChainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Intent stop = new Intent(this, DiagnosticService.class).setAction(STOP).putExtra(RUN, job.run);
        int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        return new Notification.Builder(this).setSmallIcon(android.R.drawable.stat_notify_sync)
                .setContentTitle("EXERCIȚIU · Jurnal T" + job.access.node)
                .setContentText("Diagnostic Wi-Fi prin Motorola · cel mult 90 min")
                .setContentIntent(PendingIntent.getActivity(this, 37, show, flags))
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Oprește diagnosticul",
                        PendingIntent.getService(this, job.run, stop, flags))
                .setOnlyAlertOnce(true).setOngoing(true).build();
    }

    private void cleanup(boolean failure) {
        main.removeCallbacks(check);
        LogEnrollment.Job old = job;
        job = null;
        if (old != null) registry(this).end(old, failure);
        Thread worker = task;
        task = null;
        if (worker != null) worker.interrupt();
        if (old != null && (worker == null || !worker.isAlive())) old.access.close();
        LogLink connection = link;
        link = null;
        if (connection != null && worker != null && worker.isAlive())
            new Thread(connection::close, "Voost - închidere jurnal").start();
        if (radio != null && radio.isHeld()) {
            try { radio.release(); } catch (RuntimeException ignored) { }
        }
        if (cpu != null && cpu.isHeld()) {
            try { cpu.release(); } catch (RuntimeException ignored) { }
        }
        radio = null;
        cpu = null;
        stopForeground(STOP_FOREGROUND_REMOVE);
    }

    private void finish(boolean failure) {
        cleanup(failure);
        stopSelf();
    }

    @Override public void onDestroy() {
        cleanup(false);
        super.onDestroy();
    }
}
