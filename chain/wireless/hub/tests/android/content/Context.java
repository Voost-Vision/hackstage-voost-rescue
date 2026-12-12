package android.content;

import android.net.wifi.WifiManager;

public class Context {
    public final WifiManager wifi = new WifiManager();

    public <T> T getSystemService(Class<T> type) {
        return type.cast(wifi);
    }
}
