package android.app;

import android.content.Context;

public class Notification {
    public static class Builder {
        public Builder(Context context) {}
        public Builder(Context context, String channel) {}
        public Builder setSmallIcon(int icon) { return this; }
        public Builder setContentTitle(CharSequence title) { return this; }
        public Builder setContentText(CharSequence text) { return this; }
        public Builder setContentIntent(PendingIntent intent) { return this; }
        public Builder addAction(int icon, CharSequence label, PendingIntent intent) { return this; }
        public Builder setOnlyAlertOnce(boolean once) { return this; }
        public Builder setOngoing(boolean ongoing) { return this; }
        public Notification build() { return new Notification(); }
    }
}
