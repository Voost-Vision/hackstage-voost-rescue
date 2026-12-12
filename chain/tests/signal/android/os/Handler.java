package android.os;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

// Simulate one UI thread with a controllable clock, including callbacks posting callbacks.
public final class Handler {
    private static long now;
    private static final List<Event> queue = new ArrayList<>();
    private static final class Event {
        Handler owner;
        Runnable action;
        long due;
    }
    public Handler(Looper looper) { assert looper == Looper.getMainLooper(); }
    public boolean postDelayed(Runnable action, long delay) {
        Event e = new Event();
        e.owner = this;
        e.action = action;
        e.due = now + delay;
        queue.add(e);
        queue.sort(Comparator.comparingLong(event -> event.due));
        return true;
    }
    public void removeCallbacks(Runnable action) {
        queue.removeIf(e -> e.owner == this && e.action == action);
    }
    public void removeCallbacksAndMessages(Object token) {
        assert token == null;
        queue.removeIf(e -> e.owner == this);
    }
    public static void advance(long ms) {
        long end = now + ms;
        while (!queue.isEmpty() && queue.get(0).due <= end) {
            Event next = queue.remove(0);
            now = next.due;
            next.action.run();
        }
        now = end;
    }
    public static int size() { return queue.size(); }
}
