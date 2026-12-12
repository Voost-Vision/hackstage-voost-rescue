package ro.voost.mesh;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

// One instance per GATT server. The device is an opaque connection handle.
// Only offer() is also called outside the relay's worker thread.
final class BleRelayProtocol<D> {
    private static final int REGISTER = 0xf0;
    private static final int RELEASE = 0xf1;
    interface OnRelease { void accept(int slot); }
    private static final int PART = 16;
    private static final int PARTS = 4;
    private static final int PER_DEVICE = 8;

    private static final class Peer {
        boolean subscribed;
        boolean requiresPath;
        int port = -1;
        int header;
        int next;
        final byte[] body = new byte[PART * PARTS];
    }

    private final Map<D, Peer> peers = new HashMap<>();
    private final byte[] path;
    private final OnRelease released;
    private final boolean deskHere;
    // In automatic mode only individual registrations reserve ports. A return
    // route is learned separately, from a complete request on that slot.
    private final Map<Integer, D> ports = new HashMap<>();
    private final Map<Integer, D> owners = new HashMap<>();
    private final ArrayDeque<Transfer<D>> queue = new ArrayDeque<>();
    private Transfer<D> pending;

    BleRelayProtocol() {
        this(null);
    }

    BleRelayProtocol(byte[] path) {
        this(path, null);
    }

    BleRelayProtocol(byte[] path, OnRelease released) {
        this(path, released, false);
    }

    BleRelayProtocol(byte[] path, OnRelease released, boolean deskHere) {
        if (deskHere && (path == null || path.length != 5 || path[0] != 0x72)) {
            throw new IllegalArgumentException("Dispeceratul necesită un capăt BLE");
        }
        this.deskHere = deskHere;
        this.path = copyPath(path);
        this.released = released;
    }

    static byte[] copyPath(byte[] path) {
        if (path == null) return null;
        if (path.length != 5 && path.length != 9 && path.length != 13) {
            throw new IllegalArgumentException("Lungime de traseu invalidă");
        }
        return path.clone();
    }

    synchronized void connect(D device) {
        disconnect(device);
        peers.put(device, new Peer());
    }

    synchronized void disconnect(D device) {
        Peer peer = peers.remove(device);
        if (peer == null || peer.port < 0) return;
        if (peer.port != Frame.COMBINED) ports.remove(peer.port);
        else if (path == null) ports.clear();
        for (int slot = 0; slot < Frame.DESK; slot++) forget(device, slot);
        for (Iterator<Transfer<D>> it = queue.iterator(); it.hasNext();) {
            Transfer<D> t = it.next();
            if (t.device.equals(device)) it.remove();
        }
        // Android may still report a completion. Keep its identity separate
        // from the queue, even if the same device immediately registers again.
    }

    // The branch can stay connected for another phone after this one moves.
    // Forward a release only when it actually removed our current route.
    private void forget(D device, int slot) {
        if (path == null || !device.equals(owners.get(slot))) return;
        owners.remove(slot);
        Peer desk = peers.get(ports.get(Frame.DESK));
        if (desk != null && desk.header == slot) desk.next = 0;
        for (Iterator<Transfer<D>> it = queue.iterator(); it.hasNext();) {
            if (it.next().frame.slot == slot) it.remove();
        }
        if (released != null) released.accept(slot);
    }

    boolean subscribed(D device) {
        Peer peer = peers.get(device);
        return peer != null && peer.subscribed;
    }

    List<D> subscribers() {
        ArrayList<D> result = new ArrayList<>();
        for (D device : peers.keySet()) if (subscribed(device)) result.add(device);
        return result;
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
        for (Peer peer : peers.values()) {
            if (peer.port == Frame.COMBINED) mask |= deskHere ? 3 : 7;
            else if (peer.port >= 0) mask |= 1 << peer.port;
        }
        return mask;
    }

    private boolean allowsDesk() {
        return path == null || path[0] != 0x72 || deskHere;
    }

    boolean waitingForRole() {
        int roles = allowsDesk() ? 7 : 3;
        return (mask() & roles) != roles;
    }

    // Drop all session state and return only the connections we should cancel.
    synchronized Iterable<D> shutdown() {
        List<D> result = subscribers();
        if (released != null) for (int slot : owners.keySet()) released.accept(slot);
        peers.clear();
        ports.clear();
        owners.clear();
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
        return peer.header >= 2 ? Frame.DESK : peer.header;
    }

    void abort(D device) {
        Peer peer = peers.get(device);
        if (peer != null) peer.next = 0;
    }

    private void register(D device, Peer peer, byte[] value) throws IOException {
        if (value.length < 2) throw new IOException("Înregistrare incompletă");
        int port = value[1] & 0xff;
        boolean extended = value.length > 2;
        if (peer.port >= 0 && (peer.port != port || peer.requiresPath != extended)) {
            throw new IOException("Rol deja înregistrat");
        }
        if (extended) {
            // A relay that saw a stale path cannot fall back to a plain phone
            // registration on the same subscription.
            if (path == null || port != Frame.COMBINED) throw new IOException("Înregistrare invalidă");
            peer.requiresPath = true;
            if (path.length == 13 || value.length != path.length + 2
                    || !Arrays.equals(path, Arrays.copyOfRange(value, 2, value.length))) {
                throw new IOException("Traseu indisponibil");
            }
        } else if (peer.requiresPath) {
            throw new IOException("Traseu necesar");
        }
        if (peer.port == port) return;
        if (port != Frame.COMBINED) {
            // A route toward a desk has exactly one terminal, on its BLE root.
            if (port == Frame.DESK && !allowsDesk())
                throw new IOException("Dispecerat indisponibil pe această cale");
            if (port > Frame.DESK || ports.containsKey(port) || owners.containsKey(port)) {
                throw new IOException("Port indisponibil");
            }
            ports.put(port, device);
        } else if (path == null) {
            if (!ports.isEmpty()) throw new IOException("Port indisponibil");
            for (int p = 0; p <= Frame.DESK; p++) ports.put(p, device);
        }
        peer.port = port;
    }

    private D recipient(int destination, int slot) {
        if (path == null) return ports.get(destination);
        D owner = owners.get(slot);
        if (owner == null || destination != Frame.DESK) return owner;
        if (deskHere) return ports.get(Frame.DESK);
        // The echo desk is on the originating combined link. An individual
        // participant can only use an explicitly registered desk.
        return peers.get(owner).port == Frame.COMBINED ? owner : ports.get(Frame.DESK);
    }

    // A successful registration or partial write has no frame to deliver.
    synchronized Frame write(D device, byte[] value) throws IOException {
        Peer peer = peers.get(device);
        if (peer == null || !peer.subscribed) throw new IOException("Abonare necesară");
        int expected = peer.next;
        peer.next = 0; // Every failed write invalidates any unfinished packet.
        if (value != null && value.length > 0 && (value[0] & 0xff) == REGISTER) {
            register(device, peer, value);
            return null;
        }
        if (value != null && value.length == 2 && (value[0] & 0xff) == RELEASE) {
            int slot = value[1] & 0xff;
            if (path == null || !peer.requiresPath || peer.port != Frame.COMBINED || slot >= Frame.DESK)
                throw new IOException("Eliberare invalidă");
            forget(device, slot);
            return null;
        }
        if (peer.port < 0 || value == null || value.length != PART + 2) {
            throw new IOException("Fragment invalid");
        }
        int header = value[0] & 0xff;
        int index = value[1] & 0xff;
        if (index >= PARTS || header > (peer.port == Frame.COMBINED ? 3 : 1)
                || (peer.port < Frame.DESK && peer.port != header)
                || (index != 0 && (index != expected || header != peer.header))) {
            throw new IOException("Fragment în afara secvenței");
        }
        int slot = header & 1;
        boolean request = header < 2 && peer.port != Frame.DESK;
        if (path != null) {
            if (request) {
                D owner = owners.get(slot);
                if (owner != null && !device.equals(owner)) throw new IOException("Slot ocupat");
            } else if (!device.equals(recipient(Frame.DESK, slot))) {
                throw new IOException("Răspuns de pe altă ramură");
            }
        }
        peer.header = header;
        System.arraycopy(value, 2, peer.body, index * PART, PART);
        if (index == PARTS - 1) {
            Frame frame = Frame.data(slot, new String(peer.body, StandardCharsets.US_ASCII));
            if (path != null && request) owners.put(slot, device);
            return frame;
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
        if (frame == null || frame == Frame.PING
                || (destination != Frame.DESK && destination != frame.slot)) return false;
        D device = recipient(destination, frame.slot);
        if (device == null) return false;
        int count = 0;
        for (Transfer<D> t : queue) {
            if (t.device.equals(device) && ++count >= PER_DEVICE) return false;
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
