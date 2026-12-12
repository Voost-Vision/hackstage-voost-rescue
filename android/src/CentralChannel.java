package ro.voost.mesh;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Iterator;

// One instance per subscribed GATT connection, confined to the BLE worker.
final class CentralChannel {
    private static final int PART = 16;
    private static final int PARTS = 4;
    private static final int CAPACITY = 8;
    private final int role;
    private boolean ready;
    private static final class Pending {
        final Frame frame;
        final int header;
        Pending(Frame frame, int header) {
            this.frame = frame;
            this.header = header;
        }
    }

    private final ArrayDeque<Pending> outgoing = new ArrayDeque<>();
    private int frames;
    private int sending;
    private final byte[] incoming = new byte[PARTS * PART];
    private int slot;
    private int expected;

    CentralChannel(int role) {
        if (role != Frame.COMBINED && (role < 0 || role > Frame.DESK)) throw new IllegalArgumentException("Rol invalid");
        this.role = role;
    }

    byte[] registration() {
        return new byte[] { (byte) 0xf0, (byte) role };
    }

    boolean ready() {
        return ready;
    }

    boolean full() { return frames >= CAPACITY; }
    boolean busy() { return !outgoing.isEmpty(); }
    boolean releasing() { return busy() && current() == null; }
    Frame current() { return outgoing.isEmpty() ? null : outgoing.getFirst().frame; }
    boolean lastPart() { return sending == PARTS - 1; }

    // Both offer() and written() can return the first fragment of a packet.
    String startingPacket() {
        return sending == 0 && current() != null ? current().packet : null;
    }

    // The head stays in the queue until all four writes have succeeded.
    // A non-null result is the only write the caller should issue now.
    byte[] offer(int port, int slot, String packet) {
        if (!ready || (role != Frame.COMBINED && port != role) || full()) return null;
        try {
            Frame frame = Frame.data(slot, packet);
            frame.destination(port);
            int header = slot | (role == Frame.COMBINED && port == Frame.DESK ? 2 : 0);
            outgoing.addLast(new Pending(frame, header));
            frames++;
            return outgoing.size() == 1 ? fragment() : null;
        } catch (IOException invalid) {
            return null;
        }
    }

    // One two-byte control per slot, only on an automatic relay connection.
    // Finish the in-flight write before changing owners. Discard unsent data
    // for the departed phone, but keep the other phone's FIFO intact.
    byte[] releaseSlot(int slot) {
        if (!ready || role != Frame.COMBINED || slot < 0 || slot >= Frame.DESK) return null;
        boolean queued = false;
        Pending head = outgoing.peekFirst();
        for (Iterator<Pending> it = outgoing.iterator(); it.hasNext();) {
            Pending p = it.next();
            if (p.frame == null) {
                if (p.header == slot) queued = true;
            } else if (p != head && p.frame.slot == slot) {
                it.remove();
                frames--;
            }
        }
        if (queued) return null;
        if (head != null) outgoing.removeFirst();
        outgoing.addFirst(new Pending(null, slot));
        if (head != null) outgoing.addFirst(head);
        return head == null ? fragment() : null;
    }

    byte[] written() {
        if (!ready) {
            ready = true; // Response to the role registration.
            return null;
        }
        if (outgoing.isEmpty()) return null;
        if (releasing()) outgoing.removeFirst();
        else if (++sending == PARTS) {
            outgoing.removeFirst();
            frames--;
            sending = 0;
        }
        return outgoing.isEmpty() ? null : fragment();
    }

    private byte[] fragment() {
        Pending current = outgoing.getFirst();
        Frame frame = current.frame;
        if (frame == null) return new byte[] { (byte) 0xf1, (byte) current.header };
        byte[] value = new byte[2 + PART];
        value[0] = (byte) current.header;
        value[1] = (byte) sending;
        for (int i = 0; i < PART; i++) {
            value[2 + i] = (byte) frame.packet.charAt(sending * PART + i);
        }
        return value;
    }

    int receivingPort() {
        return role == Frame.COMBINED ? (slot >= 2 ? slot & 1 : Frame.DESK) : role;
    }

    Frame notification(byte[] value) {
        if (!ready || value == null || value.length != 2 + PART) {
            expected = 0;
            return null;
        }
        if (value[1] == 0) {
            slot = value[0];
            expected = 0;
        }
        if (value[0] != slot || value[1] != expected) {
            expected = 0;
            return null;
        }
        System.arraycopy(value, 2, incoming, expected * PART, PART);
        if (++expected != PARTS) return null;
        expected = 0;
        try {
            if (slot < 0 || slot > (role == Frame.COMBINED ? 3 : 1)) return null;
            Frame frame = Frame.data(slot & 1, new String(incoming, StandardCharsets.US_ASCII));
            frame.destination(receivingPort());
            return frame;
        } catch (IOException invalid) {
            return null;
        }
    }
}
