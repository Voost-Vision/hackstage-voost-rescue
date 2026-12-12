package ro.voost.mesh;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

// One instance per GATT server. The device is an opaque connection handle.
// Only offer() is also called outside the relay's worker thread.
final class BleRelayProtocol<D> {
    private static final int REGISTER = 0xf0;
    private static final int PART = 16;
    private static final int PARTS = 4;
    private static final int PER_PORT = 8;

    private static final class Peer {
        boolean subscribed;
        int port = -1;
        int slot;
        int next;
        final byte[] body = new byte[PART * PARTS];
    }

    private final Map<D, Peer> peers = new HashMap<>();
    private final Map<Integer, D> ports = new HashMap<>();
    private final ArrayDeque<Transfer<D>> queue = new ArrayDeque<>();
    private Transfer<D> pending;

    synchronized void connect(D device) {
        disconnect(device);
        peers.put(device, new Peer());
    }

    synchronized void disconnect(D device) {
        Peer peer = peers.remove(device);
        if (peer == null || peer.port < 0) return;
        if (peer.port == Frame.COMBINED) ports.clear();
        else ports.remove(peer.port);
        for (Iterator<Transfer<D>> it = queue.iterator(); it.hasNext();) {
            if (it.next().device.equals(device)) it.remove();
        }
        // Android may still report a completion. Keep its identity separate
        // from the queue, even if the same device immediately registers again.
    }

    boolean subscribed(D device) {
        Peer peer = peers.get(device);
        return peer != null && peer.subscribed;
    }

    boolean subscribe(D device, boolean enable) {
        Peer peer = peers.get(device);
        if (peer == null) return false;
        if (enable) peer.subscribed = true;
        else connect(device); // Unsubscribing releases the role and both buffers.
        return true;
    }

    int mask() {
        int mask = 0;
        for (int port : ports.keySet()) mask |= 1 << port;
        return mask;
    }

    // Drop all session state and return only the connections we should cancel.
    synchronized Iterable<D> shutdown() {
        ArrayList<D> result = new ArrayList<>();
        for (D device : peers.keySet()) if (subscribed(device)) result.add(device);
        peers.clear();
        ports.clear();
        queue.clear();
        pending = null;
        return result;
    }

    int port(D device) {
        Peer peer = peers.get(device);
        return peer == null ? -1 : peer.port;
    }

    int sendingPort(D device) {
        Peer peer = peers.get(device);
        if (peer == null) return -1;
        if (peer.port != Frame.COMBINED) return peer.port;
        return peer.slot >= 2 ? Frame.DESK : peer.slot;
    }

    void abort(D device) {
        Peer peer = peers.get(device);
        if (peer != null) peer.next = 0;
    }

    // A successful registration or partial write has no frame to deliver.
    synchronized Frame write(D device, byte[] value) throws IOException {
        Peer peer = peers.get(device);
        if (peer == null || !peer.subscribed) throw new IOException("Abonare necesară");
        int expected = peer.next;
        peer.next = 0; // Every failed write invalidates any unfinished packet.
        if (value != null && value.length == 2 && (value[0] & 0xff) == REGISTER) {
            int port = value[1] & 0xff;
            if (port == Frame.COMBINED && (ports.isEmpty() || peer.port == port)) {
                for (int p = 0; p <= Frame.DESK; p++) ports.put(p, device);
                peer.port = port;
                return null;
            }
            if (port > Frame.DESK || (peer.port != port && (peer.port >= 0 || ports.containsKey(port)))) {
                throw new IOException("Port indisponibil");
            }
            ports.put(port, device);
            peer.port = port;
            return null;
        }
        if (peer.port < 0 || value == null || value.length != PART + 2) {
            throw new IOException("Fragment invalid");
        }
        int slot = value[0] & 0xff;
        int index = value[1] & 0xff;
        if (index >= PARTS || slot > (peer.port == Frame.COMBINED ? 3 : 1)
                || (peer.port < Frame.DESK && peer.port != slot)
                || (index != 0 && (index != expected || slot != peer.slot))) {
            throw new IOException("Fragment în afara secvenței");
        }
        peer.slot = slot;
        System.arraycopy(value, 2, peer.body, index * PART, PART);
        if (index == PARTS - 1) {
            return Frame.data(slot & 1, new String(peer.body, StandardCharsets.US_ASCII));
        }
        peer.next = index + 1;
        return null;
    }

    private static final class Transfer<D> {
        final D device;
        final Frame frame;
        final int header;
        int index;

        Transfer(D device, Frame frame, int header) {
            this.header = header;
            this.device = device;
            this.frame = frame;
        }
    }

    synchronized boolean offer(int destination, Frame frame) {
        D device = ports.get(destination);
        if (device == null || frame == null || frame == Frame.PING
                || (destination != Frame.DESK && destination != frame.slot)) return false;
        int count = 0;
        for (Transfer<D> t : queue) {
            if (t.device.equals(device) && ++count >= PER_PORT) return false;
        }
        int header = frame.slot | (peers.get(device).port == Frame.COMBINED && destination != Frame.DESK ? 2 : 0);
        queue.add(new Transfer<>(device, frame, header));
        return true;
    }

    static final class Notification<D> {
        final D device;
        final Frame frame;
        final byte[] value = new byte[PART + 2];

        Notification(Transfer<D> t) {
            device = t.device;
            frame = t.frame;
            value[0] = (byte) t.header;
            value[1] = (byte) t.index;
            int start = t.index * PART;
            for (int i = 0; i < PART; i++) value[2 + i] = (byte) t.frame.packet.charAt(start + i);
        }
    }

    synchronized Notification<D> next() {
        if (pending != null || queue.isEmpty()) return null;
        pending = queue.element();
        return new Notification<>(pending);
    }

    synchronized boolean sent(D device, boolean success) {
        if (pending == null || !pending.device.equals(device)) return false;
        if (pending == queue.peek() && (!success || ++pending.index == PARTS)) queue.remove();
        pending = null;
        return true;
    }
}
