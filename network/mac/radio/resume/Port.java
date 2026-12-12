package ro.voost.mesh;

import java.io.DataInputStream;
import java.io.IOException;

// Replay the station writes against the actual automatic root. Two phones
// already hold their own slots. The only radio here is the in-memory protocol.
public final class Port {
    public static void main(String[] args) throws IOException {
        var input = new DataInputStream(System.in);
        var relay = new BleRelayProtocol<Integer>(new byte[]{0x72, 1, 0, 0, 0}, null, true);
        boolean idle = args[0].equals("idle");
        for (int port = 0; port <= Frame.DESK; ++port) {
            relay.connect(port);
            assert relay.subscribe(port, true);
            if (port != Frame.DESK || idle)
                assert relay.write(port, new byte[]{(byte) 0xf0, (byte) port}) == null;
        }
        byte[] registration = input.readNBytes(2);
        for (int i = 0; i < (idle ? 50 : 1); ++i) {
            assert relay.write(Frame.DESK, registration) == null;
            assert relay.next() == null && relay.mask() == 7;
        }
        // Put both phones on the route and start notifying the desk.
        for (int slot = 0; slot < 2; ++slot) {
            for (int part = 0; part < 4; ++part) {
                byte[] value = new byte[18];
                value[0] = (byte) slot;
                value[1] = (byte) part;
                input.readFully(value, 2, 16);
                Frame request = relay.write(slot, value);
                if (part == 3) assert relay.offer(Frame.DESK, request);
                else assert request == null;
            }
        }
        for (int i = 0; i < 8; ++i) {
            var n = relay.next();
            assert n.device == Frame.DESK && n.value[0] == i / 4 && n.value[1] == i % 4;
            if (i == 1 && idle) assert relay.write(Frame.DESK, registration) == null;
            System.out.write(n.value, 2, 16);
            assert relay.sent(Frame.DESK, true);
        }
        assert relay.mask() == 7;
        for (int i = 0; i < 8; ++i) {
            Frame reply = relay.write(Frame.DESK, input.readNBytes(18));
            if (i % 4 == 3) assert reply.slot == i / 4 && relay.offer(reply.slot, reply);
            else assert reply == null;
        }
        for (int i = 0; i < 8; ++i) {
            var n = relay.next();
            assert n.device == i / 4 && n.value[0] == i / 4 && n.value[1] == i % 4;
            System.out.write(n.value, 2, 16);
            assert relay.sent(n.device, true);
        }
        assert relay.next() == null && input.read() == -1;
        System.out.flush();
    }
}
