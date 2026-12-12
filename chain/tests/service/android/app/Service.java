package android.app;

import android.content.Context;
import android.content.Intent;
import android.os.IBinder;

public abstract class Service extends Context {
    public static final int START_STICKY = 1, START_NOT_STICKY = 2;
    public void startForeground(int id, Notification notification) {}
    public abstract int onStartCommand(Intent intent, int flags, int startId);
    public abstract IBinder onBind(Intent intent);
    public void onDestroy() {}
}
