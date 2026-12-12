package ro.voost.hub;

import android.content.Context;
import android.net.wifi.SoftApConfiguration;
import android.net.wifi.WifiManager;
import android.net.wifi.WifiManager.LocalOnlyHotspotReservation;
import android.os.Handler;
import android.os.SystemClock;
import java.io.IOException;

/** O singură cerere. Toate apelurile serverului au loc pe același fir, în ordine. */
final class Hotspot extends WifiManager.LocalOnlyHotspotCallback {
    static final long DURATION = 90 * 60_000L;
    static final String EXPIRED = "Diagnostic oprit după 90 de minute.";
    static final String STOPPED = "Diagnostic oprit.";

    interface Listener {
        void updated(Hotspot source, String[] tablets);
        void ended(Hotspot source, String reason);
    }

    private final Context context;
    private final Handler worker;
    private final long deadline;
    private Listener listener;
    private LocalOnlyHotspotReservation reservation;
    private boolean requested;
    private volatile boolean cancelled;
    private final Runnable poll = this::refresh;
    private final Runnable timeout = () -> finish("Android nu a pornit rețeaua în 30 de secunde.");

    Hotspot(Context context, Handler worker, long deadline, Listener listener) {
        this.context = context;
        this.worker = worker;
        this.deadline = deadline;
        this.listener = listener;
    }

    void start() {
        worker.post(() -> {
            if (cancelled || requested) return;
            requested = true;
            try {
                WifiManager wifi = context.getSystemService(WifiManager.class);
                if (wifi == null) {
                    finish("Wi-Fi indisponibil pe acest dispozitiv.");
                    return;
                }
                HubServer.prepare(context);
                worker.postDelayed(timeout, 30_000);
                wifi.startLocalOnlyHotspot(this, worker);
            } catch (IOException e) {
                finish("Nu putem distinge rețeaua locală de celelalte conexiuni.");
            } catch (SecurityException e) {
                finish("Android a refuzat accesul Wi-Fi. Verifică permisiunea Dispozitive din apropiere.");
            } catch (IllegalStateException e) {
                finish("Există deja o cerere Wi-Fi. Așteaptă câteva secunde și încearcă din nou.");
            } catch (RuntimeException e) {
                finish("Android nu a putut porni rețeaua locală.");
            }
        });
    }

    void cancel(String reason) {
        cancelled = true;
        worker.post(() -> finish(reason));
    }

    @Override public void onStarted(LocalOnlyHotspotReservation result) {
        // Pe API 33, răspunsul poate sosi și după oprirea cererii din aplicație.
        if (cancelled || reservation != null) {
            if (result != reservation) close(result);
            return;
        }
        worker.removeCallbacks(timeout);
        reservation = result;
        if (expired()) return;
        try {
            SoftApConfiguration ap = result == null ? null : result.getSoftApConfiguration();
            if (ap == null) {
                finish("Lipsește configurația rețelei locale.");
                return;
            }
            int security = ap.getSecurityType();
            if (security != SoftApConfiguration.SECURITY_TYPE_WPA2_PSK
                    && security != SoftApConfiguration.SECURITY_TYPE_WPA3_SAE_TRANSITION) {
                finish("Rețea incompatibilă. Tabletele necesită WPA2 sau modul mixt WPA2/WPA3.");
                return;
            }
            if (cancelled) return;
            HubServer.start(context, ap);
            refresh();
        } catch (IOException | RuntimeException e) {
            finish("Serverul local nu a putut porni. Verifică pregătirea pentru probă.");
        }
    }

    private boolean expired() {
        if (SystemClock.elapsedRealtime() < deadline) return false;
        finish(EXPIRED);
        return true;
    }

    private void refresh() {
        if (cancelled || expired()) return;
        try {
            if (!HubServer.alive()) {
                finish("Serverul local s-a oprit. Repornește diagnosticul pentru o nouă probă.");
                return;
            }
            String[] tablets = new String[3];
            for (int i = 0; i < tablets.length; i++) tablets[i] = HubServer.state(i + 1);
            listener.updated(this, tablets);
            worker.postDelayed(poll, Math.min(1_000L, Math.max(0, deadline - SystemClock.elapsedRealtime())));
        } catch (RuntimeException e) {
            finish("Nu am putut verifica starea tabletelor. Diagnosticul s-a oprit.");
        }
    }

    @Override public void onStopped() {
        finish("Android a oprit rețeaua locală. Pornește din nou când ești pregătit.");
    }

    @Override public void onFailed(int reason) {
        switch (reason) {
            case ERROR_NO_CHANNEL:
                finish("Niciun canal Wi-Fi disponibil. Încearcă din nou mai târziu.");
                break;
            case ERROR_INCOMPATIBLE_MODE:
                finish("Modul Wi-Fi actual este incompatibil. Verifică dacă telefonul partajează internet.");
                break;
            case ERROR_TETHERING_DISALLOWED:
                finish("Telefonul nu permite crearea rețelei locale.");
                break;
            default:
                finish("Rețeaua locală nu a pornit. Încearcă din nou din această aplicație.");
        }
    }

    private void finish(String reason) {
        if (listener == null) return;
        cancelled = true;
        worker.removeCallbacks(timeout);
        worker.removeCallbacks(poll);
        try {
            HubServer.stop();
        } catch (RuntimeException e) {
            reason = "Nu am putut confirma oprirea serverului local.";
        } finally {
            if (!close(reservation)) reason = "Nu am putut confirma închiderea rețelei locale.";
            reservation = null;
        }
        listener.ended(this, reason);
        listener = null;
    }

    private static boolean close(LocalOnlyHotspotReservation result) {
        try {
            if (result != null) result.close();
            return true;
        } catch (RuntimeException e) {
            return false;
        }
    }
}
