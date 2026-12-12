package android.os;

import java.util.ArrayDeque;
import java.util.TreeMap;

// One service per JVM. Callbacks can arrive in a batch before the main queue runs.
public class Handler {
    private static final TreeMap<Long, ArrayDeque<Runnable>> main = new TreeMap<>();
    public Handler(Looper looper) {}
    public boolean post(Runnable action) { return postDelayed(action, 0); }
    public boolean postDelayed(Runnable action, long delay) {
        long time = SystemClock.elapsedRealtime() + delay;
        return main.computeIfAbsent(time, key -> new ArrayDeque<>()).offer(action);
    }
    public void removeCallbacksAndMessages(Object token) { main.clear(); }
    public static void drain() {
        while (!main.isEmpty() && main.firstKey() <= SystemClock.elapsedRealtime()) {
            ArrayDeque<Runnable> queue = main.firstEntry().getValue();
            Runnable action = queue.remove();
            if (queue.isEmpty()) main.pollFirstEntry();
            action.run();
        }
    }
}
