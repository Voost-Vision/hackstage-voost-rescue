package ro.voost.mesh;

import java.util.ArrayDeque;
import java.util.ArrayList;

// One foreground participant. D is an opaque, in-memory connection handle.
final class RelayChoice<D> {
    static final int SEARCH_MS = 3000;
    private static final int CANDIDATE_MS = 6000;
    private static final int GRACE_MS = 7000;
    private static final int PROBE_INTERVAL_MS = 15000;
    private static final int HISTORY = 8;

    // Shared across short-lived Central instances. Never retain a peer here.
    static final class ScanPacer {
        private long next;

        synchronized long reserve(long now) {
            if (now < next) return next - now;
            next = now + 7000;
            return 0;
        }

        synchronized void throttled(long now) {
            next = Math.max(next, now + 30000);
        }
    }

    private final ArrayList<D> missed = new ArrayList<>();
    private final ArrayDeque<String> replies = new ArrayDeque<>();
    private D current;
    private D candidate;
    private long candidateUntil;
    private String request;
    private long probeAt;
    private boolean confirmed;

    void connecting(D device) {
        current = device;
    }

    void disconnected(boolean closed) {
        if (closed) missed.clear();
        else if (current != null) {
            missed.remove(current);
            if (!confirmed) {
                if (missed.size() == HISTORY) missed.remove(0);
                missed.add(current);
            }
        }
        current = candidate = null;
        request = null;
        replies.clear();
        confirmed = false;
    }

    // Prefer a new peer, otherwise the least recently attempted one.
    // Repeated advertisements from the current peer are never alternatives.
    boolean seen(D device, long now) {
        if (device.equals(current)) return false;
        int rank = missed.indexOf(device);
        if (candidate == null || rank < missed.indexOf(candidate)) candidate = device;
        // A known peer waits for the end of the search and the next retry.
        if (device.equals(candidate)) candidateUntil = now + CANDIDATE_MS;
        return rank < 0;
    }

    D candidate(long now) {
        return now < candidateUntil ? candidate : null;
    }

    void forgetCandidate() {
        candidate = null;
    }

    boolean beginRequest(String packet, long now) {
        if (packet.equals(request)) return false;
        request = packet;
        confirmed = false;
        replies.clear();
        candidate = null;
        probeAt = now + GRACE_MS;
        return true;
    }

    // Called only between packets, on a retry. The timer alone cannot move
    // an idle participant to another relay.
    boolean needsSearch(long now) {
        if (confirmed || now < probeAt) return false;
        probeAt = now + PROBE_INTERVAL_MS;
        candidate = null;
        return true;
    }

    void received(String packet) {
        if (request == null || confirmed) return;
        if (replies.size() == HISTORY) replies.removeFirst();
        replies.addLast(packet);
    }

    // Only the endpoint can authenticate a reply. Match its asynchronous
    // verdict to a notification from this connection, not another path.
    boolean confirmed(String packet) {
        if (!replies.contains(packet)) return false;
        replies.clear();
        confirmed = true;
        candidate = null;
        return true;
    }
}
