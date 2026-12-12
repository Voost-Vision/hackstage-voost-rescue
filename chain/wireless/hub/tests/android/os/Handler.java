package android.os;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public final class Handler {
    private static class Call {
        long time;
        Runnable action;
    }

    private final List<Call> pending = new ArrayList<>();

    public void post(Runnable action) {
        postDelayed(action, 0);
    }

    public void postDelayed(Runnable action, long delay) {
        Call call = new Call();
        call.time = SystemClock.now + delay;
        call.action = action;
        pending.add(call);
    }

    public void removeCallbacks(Runnable action) {
        pending.removeIf(call -> call.action == action);
    }

    public void advance(long ms) {
        SystemClock.now += ms;
        while (!pending.isEmpty()) {
            pending.sort(Comparator.comparingLong(call -> call.time));
            if (pending.get(0).time > SystemClock.now) break;
            pending.remove(0).action.run();
        }
    }

    public boolean idle() {
        return pending.isEmpty();
    }
}
