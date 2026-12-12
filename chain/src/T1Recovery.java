package ro.voost.mesh;

import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;

// Present only as an explicit control on the supervised V2 exercise build.
// Permission lives in the running service, never in the tablet's saved setup.
final class T1Recovery implements ChainService.Restart {
    private static final String FLAG = "ro.voost.chain.dedicatedT1";
    private final Context context;

    static boolean available(Context context) {
        if (Build.VERSION.SDK_INT != 25 || !"V2".equals(Build.MODEL)
                || !"SUNMI".equalsIgnoreCase(Build.MANUFACTURER)) return false;
        try {
            ApplicationInfo info = context.getPackageManager().getApplicationInfo(
                    context.getPackageName(), PackageManager.GET_META_DATA);
            return info.metaData != null && info.metaData.getBoolean(FLAG, false);
        } catch (PackageManager.NameNotFoundException | RuntimeException missing) {
            return false;
        }
    }

    T1Recovery(Context context) {
        this.context = context.getApplicationContext();
    }

    @SuppressWarnings("deprecation") // Explicitly limited to the supervised Android 7.1 device.
    @Override public boolean begin(java.util.function.BooleanSupplier stillQuiet, Runnable restored, Runnable failed) {
        if (!available(context) || Settings.Global.getInt(context.getContentResolver(),
                Settings.Global.AIRPLANE_MODE_ON, 0) != 1) return false;
        BluetoothManager manager = context.getSystemService(BluetoothManager.class);
        BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
        if (adapter == null || adapter.getState() != BluetoothAdapter.STATE_ON) return false;
        Restore restore = new Restore(adapter, restored, failed);
        if (!stillQuiet.getAsBoolean() || !adapter.disable()) return false;
        // Once Android accepts OFF, restoring ON must survive Activity recreation
        // and a normal service stop. Never submit another disable request.
        restore.start();
        return true;
    }

    private static final class Restore implements Runnable {
        private final Handler timer = new Handler(Looper.getMainLooper());
        private final long start = SystemClock.elapsedRealtime();
        private final BluetoothAdapter adapter;
        private final Runnable restored, failed;
        private int attempts;
        private boolean transition;
        private long nextTry;
        Restore(BluetoothAdapter adapter, Runnable restored, Runnable failed) {
            this.adapter = adapter;
            this.restored = restored;
            this.failed = failed;
        }
        void start() { timer.postDelayed(this, 350); }

        @SuppressWarnings("deprecation")
        @Override public void run() {
            long now = SystemClock.elapsedRealtime();
            boolean ready = false;
            try {
                int state = adapter.getState();
                ready = state == BluetoothAdapter.STATE_ON && (transition || attempts > 0);
                if (state == BluetoothAdapter.STATE_OFF || state == BluetoothAdapter.STATE_TURNING_OFF)
                    transition = true;
                if (state == BluetoothAdapter.STATE_OFF && attempts < 3 && now >= nextTry) {
                    attempts++;
                    nextTry = now + 3000;
                    adapter.enable();
                }
            } catch (RuntimeException unavailable) {
                // Android's Bluetooth process can be transiently unavailable at OFF.
            }
            if (ready) {
                restored.run();
                return;
            }
            if (now - start >= 30000 && (attempts == 0 || now >= nextTry)) {
                failed.run();
                return;
            }
            start();
        }
    }
}
