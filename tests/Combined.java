package ro.voost.mesh;

import java.io.IOException;

// The two-device exercise shares a single GATT connection between three endpoints.
// Both directions must go through the remote relay, including repeated messages.
public final class Combined {
    public static void main(String[] args) throws Exception {
        CentralChannel client = new CentralChannel(Frame.COMBINED);
        BleRelayProtocol<String> links = new BleRelayProtocol<>();
        links.connect("m");
        links.subscribe("m", true);
        links.write("m", client.registration());
        client.written();
        assert links.mask() == 7;
        links.connect("second");
        links.subscribe("second", true);
        try {
            links.write("second", new CentralChannel(0).registration());
            throw new AssertionError("Port dublat");
        } catch (IOException expected) {}
        for (int i = 0; i < 10; i++) {
            for (int slot = 0; slot < 2; slot++) {
                for (int from : new int[]{slot, 2}) {
                    String packet = String.valueOf((char)('A' + i)).repeat(62) + "==";
                    Frame received = null;
                    for (byte[] part = client.offer(from, slot, packet); part != null; part = client.written()) {
                        received = links.write("m", part);
                    }
                    assert received != null && received.slot == slot && received.packet.equals(packet);
                    assert links.sendingPort("m") == from;
                    int to = received.destination(from);
                    assert links.offer(to, received);
                    Frame returned = null;
                    BleRelayProtocol.Notification<String> event;
                    while ((event = links.next()) != null) {
                        returned = client.notification(event.value);
                        links.sent("m", true);
                    }
                    assert returned != null && returned.packet.equals(packet) && returned.slot == slot;
                    assert client.receivingPort() == to;
                }
            }
        }
        links.disconnect("m");
        assert links.mask() == 0;
        System.out.println("OK · roluri grupate BLE, ambele direcții și ambele telefoane");
    }
}
