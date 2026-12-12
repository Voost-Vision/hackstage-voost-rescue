package android.content;

import android.app.NotificationManager;
import android.os.PowerManager;

public class Context {
    public static final int MODE_PRIVATE = 0;
    public static final String POWER_SERVICE = "power";
    private final SharedPreferences preferences = new SharedPreferences();
    private final PowerManager power = new PowerManager();

    public SharedPreferences getSharedPreferences(String name, int mode) { return preferences; }
    public Object getSystemService(String key) { return POWER_SERVICE.equals(key) ? power : null; }
    public <T> T getSystemService(Class<T> type) {
        if (type == PowerManager.class) return type.cast(power);
        if (type == NotificationManager.class) return type.cast(new NotificationManager());
        throw new AssertionError(type);
    }
    // The test drives onStartCommand and onDestroy separately.
    public void startForegroundService(Intent intent) {}
    public void startService(Intent intent) {}
    public boolean stopService(Intent intent) { return true; }
}
