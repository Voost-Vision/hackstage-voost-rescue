package android.os;

import java.util.Comparator;
import java.util.PriorityQueue;

// One virtual timeline. Each simulated Android process has a main looper
// and separate workers. Radio callbacks can also arrive outside a worker.
public final class Looper {
    private static Looper active;
    public static long now;
    private static long order;
    private static final PriorityQueue<Task> queue = new PriorityQueue<>(
        Comparator.comparingLong((Task t) -> t.at).thenComparingLong(t -> t.order));

    private static class Task {
        long at, order;
        Handler handler;
        Runnable action;
    }

    private final int sdk;
    private final Looper main;
    private boolean stopped;

    public Looper(int sdk) { this.sdk = sdk; main = this; }
    public Looper() { sdk = active.sdk; main = active.main; }
    public static Looper getMainLooper() { return active.main; }
    public boolean isCurrentThread() { return this == active; }

    public void run(Runnable action) {
        Looper previous = active;
        int previousSdk = Build.VERSION.SDK_INT;
        active = this;
        Build.VERSION.SDK_INT = sdk;
        try { action.run(); }
        finally { active = previous; Build.VERSION.SDK_INT = previousSdk; }
    }

    public void quit() {
        stopped = true;
        queue.removeIf(t -> t.handler.getLooper() == this);
    }

    boolean schedule(Handler handler, Runnable action, long delay) {
        if (stopped) return false;
        Task t = new Task();
        t.at = now + Math.max(delay, 0);
        t.order = delay < 0 ? -(++order) : ++order;
        t.handler = handler;
        t.action = action;
        return queue.add(t);
    }

    void remove(Handler handler, Runnable action) {
        queue.removeIf(t -> t.handler == handler && (action == null || t.action == action));
    }

    public static void reset() { queue.clear(); now = order = 0; }

    public static void advance(long ms) {
        long end = now + ms;
        int budget = 100000;
        while (!queue.isEmpty() && queue.peek().at <= end) {
            if (--budget == 0) throw new AssertionError("Callback loop at " + now);
            Task t = queue.remove();
            now = t.at;
            t.handler.getLooper().run(t.action);
        }
        now = end;
    }
}
