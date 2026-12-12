package android.os;

import java.util.ArrayList;
import java.util.List;

public class PowerManager {
    public static final int PARTIAL_WAKE_LOCK = 1;
    private final List<WakeLock> locks = new ArrayList<>();

    public WakeLock newWakeLock(int kind, String tag) {
        if (kind != PARTIAL_WAKE_LOCK) throw new AssertionError("Tip de blocare neașteptat");
        WakeLock lock = new WakeLock();
        locks.add(lock);
        return lock;
    }

    public void checkReleased() {
        for (WakeLock lock : locks) {
            if (lock.isHeld()) throw new AssertionError("WakeLock rămas activ");
        }
    }

    public static class WakeLock {
        private long deadline;
        private int holds;
        private boolean counted = true;
        public void setReferenceCounted(boolean value) { counted = value; }
        public void acquire(long timeout) {
            if (timeout <= 0) throw new AssertionError("Durată de blocare nepozitivă");
            holds = counted && isHeld() ? holds + 1 : 1;
            deadline = SystemClock.elapsedRealtime() + timeout;
        }
        public boolean isHeld() { return holds > 0 && SystemClock.elapsedRealtime() < deadline; }
        public void release() {
            if (!isHeld()) throw new AssertionError("WakeLock inactiv");
            holds = counted ? holds - 1 : 0;
        }
    }
}
