package ro.voost.mesh;

import java.util.ArrayDeque;
import java.util.ArrayList;

// One foreground participant. D is an opaque, in-memory connection handle.
final class RelayChoice<D> {
    static final int SEARCH_MS = 3000;
    private static final int CANDIDATE_MS = 6000;
    private static final int GRACE_MS = 7000;
    private static final int PROBE_INTERVAL_MS = 15000;
    private static final int SILENCE_MS = 12000;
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
    private final ArrayList<D> pointPeers = new ArrayList<>();
    private final ArrayDeque<String> replies = new ArrayDeque<>();
    private D current;
    private D candidate;
    private long candidateUntil;
    private String request;
    private String sos;
    private boolean previousPoint;
    private long probeAt;
    private boolean confirmed;
    private boolean automatic;

    // Keep only the alternatives heard in one scan, on this worker. Signal
    // strength and hop count help select a first attempt, never a receipt.
    private static final class Peer<D> {
        final D device;
        final int missed, depth, quality;
        final long expires;

        Peer(D device, int missed, int depth, int rssi, long expires) {
            this.device = device;
            this.missed = missed;
            this.depth = depth;
            this.expires = expires;
            int dbm = rssi < 0 && rssi >= -127 ? rssi : -128;
            quality = depth == 0 ? dbm - 200 : dbm - 12 * (depth - 1);
        }

        boolean before(Peer<D> other) {
            if (missed != other.missed) return missed < other.missed;
            return quality > other.quality || (quality == other.quality && depth < other.depth);
        }
    }

    private final ArrayList<Peer<D>> options = new ArrayList<>();

    void automatic(boolean enabled) { automatic = enabled; }
    boolean automatic() { return automatic; }
    void newScan() { options.clear(); }

    // Depth 0 means an older relay with no advertised path. A negative
    // depth explicitly withdraws an echo, malformed or ambiguous path.
    int offer(D device, int depth, int rssi, long now) {
        if (device == null || device.equals(current)) return -1;
        options.removeIf(p -> device.equals(p.device) || p.expires <= now);
        // Only a voluntary switch can skip a peer. After a real loss even
        // the sole previously tried route must be eligible for reconnection.
        if (depth < 0 || (current != null && pointPeers.contains(device))) return -1;
        Peer<D> peer = new Peer<>(device, missed.indexOf(device), depth, rssi, now + CANDIDATE_MS);
        int index = 0;
        while (index < options.size() && !peer.before(options.get(index))) index++;
        if (index >= HISTORY) return -1;
        options.add(index, peer);
        if (options.size() > HISTORY) options.remove(HISTORY);
        if (peer.missed >= 0) return 2000;
        if (depth == 1 && peer.quality >= -65) return 0;
        return 180;
    }

    D next(long now) {
        // Choosing with no live link starts recovery. A lost peer may
        // return later, even after we have reconnected through a fallback.
        if (current == null) pointPeers.clear();
        while (!options.isEmpty()) {
            Peer<D> peer = options.remove(0);
            if (peer.expires > now && !peer.device.equals(current)) return peer.device;
        }
        return null;
    }

    void connecting(D device) {
        current = device;
    }

    void disconnected(boolean closed) {
        if (closed) {
            missed.clear();
            pointPeers.clear();
            sos = null;
            options.clear();
        }
        else if (current != null) {
            missed.remove(current);
            if (!confirmed) {
                if (missed.size() == HISTORY) missed.remove(0);
                missed.add(current);
            }
        }
        current = candidate = null;
        previousPoint = false;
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

    // One automatic session starts with the SOS. Until take, the endpoint
    // alternates its single optional point with that SOS. Only consecutive
    // point writes on one link count as trying that peer for the point alone.
    // Across links retain the SOS as an opaque key, never the point to resend.
    String phoneRequest(String packet) {
        if (sos == null) sos = packet;
        boolean point = !sos.equals(packet);
        if (!point) pointPeers.clear();
        else if (previousPoint && !pointPeers.contains(current)) {
            if (pointPeers.size() == HISTORY) pointPeers.remove(0);
            pointPeers.add(current);
        }
        previousPoint = point;
        return sos;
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
        if (now < probeAt || (confirmed && !automatic)) return false;
        confirmed = false;
        probeAt = now + PROBE_INTERVAL_MS;
        candidate = null;
        return true;
    }

    void received(String packet) {
        if (request == null || (confirmed && !automatic)) return;
        if (replies.size() == HISTORY) replies.removeFirst();
        replies.addLast(packet);
    }

    // Only the endpoint can authenticate a reply. Match its asynchronous
    // verdict to a notification from this connection, not another path.
    boolean confirmed(String packet, long now) {
        if (!replies.contains(packet)) return false;
        replies.clear();
        confirmed = true;
        probeAt = now + SILENCE_MS;
        options.clear();
        candidate = null;
        return true;
    }
}
