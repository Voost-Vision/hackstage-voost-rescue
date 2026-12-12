package ro.voost.mesh;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;

// One instance per subscribed GATT connection, confined to the BLE worker.
final class CentralChannel {
    private static final int PART = 16;
    private static final int PARTS = 4;
    private static final int CAPACITY = 8;
    private final int role;
    private boolean ready;
    private final ArrayDeque<Frame> outgoing = new ArrayDeque<>();
    private int sending;
    private final byte[] incoming = new byte[PARTS * PART];
    private int slot;
    private int expected;

    CentralChannel(int role) {
        if (role < 0 || role > Frame.DESK) throw new IllegalArgumentException("Rol invalid");
        this.role = role;
    }

    byte[] registration() {
        return new byte[] { (byte) 0xf0, (byte) role };
    }

    boolean ready() {
        return ready;
    }

    // The head stays in the queue until all four writes have succeeded.
    // A non-null result is the only write the caller should issue now.
    byte[] offer(int port, int slot, String packet) {
        if (!ready || port != role || outgoing.size() >= CAPACITY) return null;
        try {
            Frame frame = Frame.data(slot, packet);
            frame.destination(role);
            outgoing.addLast(frame);
            return outgoing.size() == 1 ? fragment() : null;
        } catch (IOException invalid) {
            return null;
        }
    }

    byte[] written() {
        if (!ready) {
            ready = true; // Response to the role registration.
            return null;
        }
        if (outgoing.isEmpty()) return null;
        if (++sending == PARTS) {
            outgoing.removeFirst();
            sending = 0;
        }
        return outgoing.isEmpty() ? null : fragment();
    }

    private byte[] fragment() {
        Frame frame = outgoing.getFirst();
        byte[] value = new byte[2 + PART];
        value[0] = (byte) frame.slot;
        value[1] = (byte) sending;
        for (int i = 0; i < PART; i++) {
            value[2 + i] = (byte) frame.packet.charAt(sending * PART + i);
        }
        return value;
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
            Frame frame = Frame.data(slot, new String(incoming, StandardCharsets.US_ASCII));
            frame.destination(role);
            return frame;
        } catch (IOException invalid) {
            return null;
        }
    }
}
