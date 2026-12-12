package ro.voost.hub;

import android.content.Context;
import android.net.wifi.SoftApConfiguration;
import android.net.wifi.WifiManager.LocalOnlyHotspotReservation;
import android.os.Handler;
import android.os.SystemClock;
import java.util.Arrays;

import static android.net.wifi.SoftApConfiguration.*;
import static android.net.wifi.WifiManager.LocalOnlyHotspotCallback.*;

public final class HotspotTest implements Hotspot.Listener {
    private final Context context = new Context();
    private final Handler worker = new Handler();
    private final Hotspot session = new Hotspot(context, worker, SystemClock.elapsedRealtime() + 5_400_000, this);
    private String reason;
    private int updates;

    @Override public void updated(Hotspot source, String[] states) {
        assert source == session && reason == null;
        assert Arrays.equals(states, new String[]{"în așteptare", "conectată", "fără date"});
        updates++;
    }

    @Override public void ended(Hotspot source, String message) {
        assert source == session && reason == null;
        assert !message.isEmpty() && !message.contains("detaliu intern");
        reason = message;
    }

    private HotspotTest() {
        HubServer.reset(context);
    }

    private void begin() {
        session.start();
        worker.advance(0);
        assert context.wifi.request == session;
    }

    private LocalOnlyHotspotReservation started(int type) {
        LocalOnlyHotspotReservation r = new LocalOnlyHotspotReservation(
                type < 0 ? null : new SoftApConfiguration(type));
        context.wifi.request.onStarted(r);
        return r;
    }

    private void checkClosed(int starts) {
        int count = updates;
        int checks = HubServer.checks;
        session.onStopped();
        session.onFailed(ERROR_NO_CHANNEL);
        worker.advance(5_400_000);
        assert worker.idle() && reason != null && !HubServer.active;
        assert HubServer.stops == 1 && HubServer.starts == starts;
        assert count == updates && checks == HubServer.checks;
    }

    private void normal(int type) {
        begin();
        session.start();
        worker.advance(0);
        LocalOnlyHotspotReservation first = started(type);
        session.onStarted(first);
        assert started(type).closes == 1;
        assert first.closes == 0 && HubServer.starts == 1;
        assert updates == 1 && HubServer.nodes.equals("123");
        worker.advance(1000);
        assert updates == 2 && HubServer.nodes.equals("123123");
        session.cancel(Hotspot.STOPPED);
        worker.advance(0);
        assert reason.equals(Hotspot.STOPPED) && first.closes == 1;
        checkClosed(1);
    }

    private void oldCallbacks() {
        begin();
        session.cancel(Hotspot.STOPPED);
        worker.advance(0);
        checkClosed(0);
        HotspotTest next = new HotspotTest();
        next.begin();
        LocalOnlyHotspotReservation active = next.started(SECURITY_TYPE_WPA2_PSK);
        assert started(SECURITY_TYPE_WPA2_PSK).closes == 1;
        session.onStopped();
        assert HubServer.active && HubServer.stops == 0 && active.closes == 0;
        next.session.cancel(Hotspot.STOPPED);
        next.worker.advance(0);
        next.checkClosed(1);
    }

    private void expire() {
        begin();
        LocalOnlyHotspotReservation r = started(SECURITY_TYPE_WPA2_PSK);
        worker.advance(5_399_999);
        assert reason == null && HubServer.active;
        worker.advance(1);
        assert reason.equals(Hotspot.EXPIRED) && r.closes == 1;
        checkClosed(1);
    }

    private void late(boolean timeout) {
        begin();
        if (timeout) worker.advance(30_000);
        else session.cancel(Hotspot.STOPPED);
        assert started(SECURITY_TYPE_WPA2_PSK).closes == 1;
        worker.advance(0);
        assert timeout ? reason.contains("30") : reason.equals(Hotspot.STOPPED);
        checkClosed(0);
    }

    private void failure(int mode) {
        begin();
        HubServer.failStart = mode == 0;
        HubServer.failState = mode == 1;
        LocalOnlyHotspotReservation r = started(SECURITY_TYPE_WPA2_PSK);
        if (mode == 2) {
            HubServer.active = false;
            worker.advance(1_000);
        }
        if (mode == 3 || mode == 4) {
            HubServer.failStop = mode == 4;
            session.onStopped();
        }
        assert r.closes == 1 && reason != null;
        checkClosed(1);
    }

    public static void main(String[] args) {
        assert Hotspot.DURATION == 5_400_000;
        for (int type : new int[]{SECURITY_TYPE_WPA2_PSK, SECURITY_TYPE_WPA3_SAE_TRANSITION})
            new HotspotTest().normal(type);
        for (int type : new int[]{-1, SECURITY_TYPE_OPEN, SECURITY_TYPE_WPA3_SAE}) {
            HotspotTest test = new HotspotTest();
            test.begin();
            assert test.started(type).closes == 1;
            test.checkClosed(0);
        }
        new HotspotTest().expire();
        new HotspotTest().late(true);
        new HotspotTest().late(false);
        new HotspotTest().oldCallbacks();
        for (int mode = 0; mode < 5; mode++) new HotspotTest().failure(mode);
        for (int code : new int[]{ERROR_NO_CHANNEL, ERROR_INCOMPATIBLE_MODE, ERROR_TETHERING_DISALLOWED, 2}) {
            HotspotTest test = new HotspotTest();
            test.begin();
            test.session.onFailed(code);
            test.checkClosed(0);
        }
        for (RuntimeException error : new RuntimeException[]{new SecurityException("detaliu intern"),
                new IllegalStateException("detaliu intern"), new UnsupportedOperationException("detaliu intern")}) {
            HotspotTest test = new HotspotTest();
            test.context.wifi.error = error;
            test.session.start();
            test.worker.advance(0);
            test.checkClosed(0);
        }
        System.out.println("Simulare OK · acces Wi-Fi, protecție, 3 stări, opriri, expirare și răspunsuri târzii.");
    }
}
