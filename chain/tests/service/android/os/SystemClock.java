package android.os;

public class SystemClock {
    private static long now = 120000;
    public static long elapsedRealtime() { return now; }
    public static void advance(long millis) { now += millis; }
}
