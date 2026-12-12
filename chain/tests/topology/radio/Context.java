package android.content;

import android.app.*;
import android.bluetooth.*;
import android.content.pm.PackageManager;
import android.os.PowerManager;

public class Context {
    public static final int MODE_PRIVATE = 0;
    public BluetoothDevice hardware;
    private final SharedPreferences preferences = new SharedPreferences();
    public Context getApplicationContext() { return this; }
    public int checkSelfPermission(String name) { return PackageManager.PERMISSION_GRANTED; }
    public PackageManager getPackageManager() { return new PackageManager(); }
    public SharedPreferences getSharedPreferences(String name, int mode) { return preferences; }

    public <T> T getSystemService(Class<T> type) {
        if (type == BluetoothManager.class) return type.cast(new BluetoothManager(hardware));
        if (type == PowerManager.class) return type.cast(new PowerManager());
        if (type == NotificationManager.class) return type.cast(new NotificationManager());
        throw new AssertionError(type);
    }

    public void startService(Intent intent) {
        if (((Service)this).onStartCommand(intent, 0, 1) != Service.START_STICKY)
            throw new AssertionError("Service refused to start");
    }
    public void startForegroundService(Intent intent) { startService(intent); }
    public void stopService(Intent intent) { ((Service)this).onDestroy(); }
}
