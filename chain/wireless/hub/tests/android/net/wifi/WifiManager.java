package android.net.wifi;

import android.os.Handler;

public final class WifiManager {
    public static class LocalOnlyHotspotCallback {
        public static final int ERROR_NO_CHANNEL = 1;
        public static final int ERROR_INCOMPATIBLE_MODE = 3;
        public static final int ERROR_TETHERING_DISALLOWED = 4;

        public void onStarted(LocalOnlyHotspotReservation result) {}
        public void onStopped() {}
        public void onFailed(int reason) {}
    }

    public static final class LocalOnlyHotspotReservation {
        public int closes;
        private final SoftApConfiguration config;

        public LocalOnlyHotspotReservation(SoftApConfiguration config) {
            this.config = config;
        }

        public SoftApConfiguration getSoftApConfiguration() {
            return config;
        }

        public void close() {
            closes++;
        }
    }

    public LocalOnlyHotspotCallback request;
    public RuntimeException error;

    public void startLocalOnlyHotspot(LocalOnlyHotspotCallback callback, Handler handler) {
        if (request != null) throw new AssertionError();
        if (error != null) throw error;
        request = callback;
    }
}
