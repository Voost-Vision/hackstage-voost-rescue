package ro.voost.mesh;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

// Ports 0 and 1 belong to participants. Port 2 belongs to the desk.
// One unsigned byte selects the return path. The relay has no content keys.
final class Frame {
    static final int DESK = 2;
    static final int RELAY = 3;
    static final int COMBINED = 4;
    static final Frame PING = new Frame(DESK, "");
    private static final Pattern PACKET = Pattern.compile("[A-Za-z0-9+/]{62}==");
    final int slot;
    final String packet;

    private Frame(int slot, String packet) {
        this.slot = slot;
        this.packet = packet;
    }

    static Frame data(int slot, String packet) throws IOException {
        if ((slot != 0 && slot != 1) || packet == null || !PACKET.matcher(packet).matches()) {
            throw new IOException("Cadru invalid");
        }
        return new Frame(slot, packet);
    }

    static Frame read(DataInputStream input) throws IOException {
        int slot = input.readUnsignedByte();
        if (slot == PING.slot) return PING;
        byte[] body = new byte[64];
        input.readFully(body);
        return data(slot, new String(body, StandardCharsets.US_ASCII));
    }

    void write(OutputStream output) throws IOException {
        output.write(slot);
        output.write(packet.getBytes(StandardCharsets.US_ASCII));
        output.flush();
    }

    int destination(int from) throws IOException {
        if (this == PING || (from != DESK && from != slot)) throw new IOException("Canal greșit");
        return from == DESK ? slot : DESK;
    }
}
