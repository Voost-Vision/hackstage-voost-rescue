package ro.voost.mesh;

import java.security.GeneralSecurityException;
import java.util.function.IntSupplier;
import java.util.function.LongSupplier;
import ro.voost.diagnostic.Invitation;

// A pending request and one active job can only live in the tablet's process.
final class LogEnrollment {
    interface Starter { void start(int run); }
    static final class Job {
        final Invitation.Access access;
        final long deadline;
        final int run;
        private boolean claimed;
        private Job(Invitation.Access access, long deadline, int run) {
            this.access = access;
            this.deadline = deadline;
            this.run = run;
        }
    }

    private final IntSupplier label;
    private final LongSupplier now;
    private Invitation.Request request;
    private long started;
    private int generation;
    private Job live;
    private String state = "STOPPED";

    LogEnrollment(IntSupplier label, LongSupplier now) {
        this.label = label;
        this.now = now;
    }

    // Key generation can be slow on API 25. Never hold the lock during it.
    String request(int n) throws GeneralSecurityException {
        final int stamp;
        final long time = now.getAsLong();
        synchronized (this) {
            if (n != label.getAsInt() || live != null) return "FAILED";
            request = null;
            stamp = ++generation;
        }
        Invitation.Request candidate = new Invitation.Request(n, time);
        synchronized (this) {
            if (stamp != generation || n != label.getAsInt() || now.getAsLong() - time >= Invitation.VALID_MS)
                return "FAILED";
            request = candidate;
            started = time;
            state = "AWAITING";
            return request.text();
        }
    }

    synchronized void expireRequest() {
        if (request != null && (now.getAsLong() - started >= Invitation.VALID_MS
                || request.node != label.getAsInt())) {
            request = null;
            state = "FAILED";
        }
    }

    String apply(String text, Starter starter) throws GeneralSecurityException {
        final Invitation.Request candidate;
        final int stamp;
        synchronized (this) {
            expireRequest();
            candidate = request;
            if (candidate == null || live != null) return "FAILED";
            request = null;
            stamp = generation;
            state = "FAILED";
        }
        Invitation.Access access = candidate.open(text, now.getAsLong());
        synchronized (this) {
            long deadline = started + access.seconds * 1000L;
            if (stamp != generation || access.node != label.getAsInt() || now.getAsLong() >= deadline
                    || now.getAsLong() - started >= Invitation.VALID_MS) {
                access.close();
                return "FAILED";
            }
            live = new Job(access, deadline, stamp);
            state = "STARTING";
        }
        try {
            starter.start(stamp);
            return "STARTING";
        } catch (RuntimeException failed) {
            synchronized (this) {
                if (live != null && live.run == stamp) retire("FAILED");
            }
            return "FAILED";
        }
    }

    synchronized Job claim(int run) {
        if (live == null || live.run != run || live.claimed) return null;
        if (!valid(live)) { retire("FAILED"); return null; }
        live.claimed = true;
        return live;
    }

    synchronized boolean valid(Job job) {
        return job != null && live == job && label.getAsInt() == job.access.node && now.getAsLong() < job.deadline;
    }

    synchronized void update(Job job, String value) {
        if (valid(job)) state = value;
    }

    synchronized void end(Job job, boolean failed) {
        if (job != null && live == job) retire(failed && valid(job) ? "FAILED" : "STOPPED");
    }

    private void retire(String terminal) {
        generation++;
        request = null;
        if (live != null && !live.claimed) live.access.close();
        live = null;
        state = terminal;
    }

    synchronized boolean stop(int n) {
        if (n < 1 || n > 3 || (live != null ? n != live.access.node : n != label.getAsInt())) return false;
        retire("STOPPED");
        return true;
    }

    synchronized int activeLabel() { return live == null ? 0 : live.access.node; }

    synchronized String state(int n) {
        expireRequest();
        if (live != null && !valid(live)) return "STOPPED";
        return n > 0 && n == label.getAsInt() ? state : "FAILED";
    }
}
