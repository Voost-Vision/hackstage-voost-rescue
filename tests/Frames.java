package ro.voost.mesh;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;

public final class Frames {
    public static void main(String[] args) throws IOException {
        String body = "A".repeat(62) + "==";
        ByteArrayOutputStream wire = new ByteArrayOutputStream();
        Frame.PING.write(wire);
        Frame.data(0, body).write(wire);
        Frame.data(1, body).write(wire);
        wire.write(1);
        DataInputStream input = new DataInputStream(new ByteArrayInputStream(wire.toByteArray()));
        assert Frame.read(input) == Frame.PING;
        for (int port = 0; port < 2; port++) {
            Frame frame = Frame.read(input);
            assert frame.packet.equals(body);
            assert frame.destination(port) == Frame.DESK;
            assert frame.destination(Frame.DESK) == port;
            try {
                frame.destination(1 - port);
                throw new AssertionError("Wrong port accepted");
            } catch (IOException expected) {}
        }
        try {
            Frame.read(input);
            throw new AssertionError("Truncated frame accepted");
        } catch (IOException expected) {}
        System.out.println("OK · cadre, direcții A/B, întrerupere în timpul citirii");
    }
}
