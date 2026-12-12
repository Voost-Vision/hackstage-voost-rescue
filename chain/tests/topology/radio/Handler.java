package android.os;

public final class Handler {
    private final Looper looper;
    public Handler(Looper looper) { this.looper = looper; }
    public Looper getLooper() { return looper; }
    public boolean post(Runnable action) { return postDelayed(action, 0); }
    public boolean postDelayed(Runnable action, long ms) { return looper.schedule(this, action, ms); }
    public void postAtFrontOfQueue(Runnable action) { postDelayed(action, -1); }
    public void removeCallbacks(Runnable action) { looper.remove(this, action); }
    public void removeCallbacksAndMessages(Object token) { looper.remove(this, null); }
}
