package ro.voost.mesh;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

// JVM exercise of exactly the state used by BleRelay. No Android or radio.
public final class BleRelayTest {
    private static final String[] DEVICES = {"A", "B", "desk"};
    private static final String BODY = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789==";
    private static final String OTHER = BODY.substring(31, 62) + BODY.substring(0, 31) + "==";
    private final BleRelayProtocol<String> links = new BleRelayProtocol<>();

    private static byte[] register(int port) {
        return new byte[] {(byte) 0xf0, (byte) port};
    }

    private static byte[] part(int slot, int index, String packet) {
        byte[] value = new byte[18];
        value[0] = (byte) slot;
        value[1] = (byte) index;
        System.arraycopy(packet.getBytes(StandardCharsets.US_ASCII), index * 16, value, 2, 16);
        return value;
    }

    private void reject(String device, byte[] value) {
        try {
            links.write(device, value);
            throw new AssertionError("Unexpected write success");
        } catch (IOException expected) {}
    }

    private void connect(String device, int port) throws IOException {
        links.connect(device);
        assert links.subscribe(device, true);
        assert links.write(device, register(port)) == null;
        assert links.port(device) == port;
    }

    private void registration() throws IOException {
        assert !links.subscribe("A", true);
        links.connect("A");
        reject("A", register(0));
        assert links.subscribe("A", true);
        reject("A", register(3));
        reject("A", register(255));
        reject("A", part(0, 0, BODY));
        assert links.mask() == 0;
        assert links.write("A", register(0)) == null;
        assert links.write("A", register(0)) == null;
        reject("A", register(2));
        links.connect("B");
        assert links.subscribe("B", true);
        reject("B", register(0));
        assert links.mask() == 1;
        assert links.subscribe("A", false);
        assert links.mask() == 0 && !links.subscribed("A") && links.subscribed("B");
        reject("A", register(0));
        assert links.write("B", register(0)) == null;
        links.disconnect("B");
        assert links.mask() == 0;
    }

    private void assembly() throws IOException {
        connect("A", 0);
        connect("B", 1);
        connect("desk", 2);
        assert links.mask() == 7;
        reject("A", part(1, 0, BODY));
        reject("B", part(0, 0, BODY));
        reject("desk", part(2, 0, BODY));
        for (int i = 0; i < 4; i++) {
            Frame a = links.write("A", part(0, i, BODY));
            Frame b = links.write("B", part(1, i, OTHER));
            if (i < 3) {
                assert a == null && b == null;
            } else {
                assert a.slot == 0 && BODY.equals(a.packet);
                assert b.slot == 1 && OTHER.equals(b.packet);
            }
        }
        reject("A", part(0, 3, BODY));
        links.write("desk", part(0, 0, BODY));
        reject("desk", part(1, 1, BODY));
        reject("desk", part(0, 1, BODY));
        for (byte[] bad : new byte[][] {null, new byte[0], new byte[17], new byte[19],
                part(0, 2, BODY), register(3), part(1, 1, BODY)}) {
            links.write("A", part(0, 0, BODY));
            reject("A", bad);
            reject("A", part(0, 1, BODY));
        }
        byte[] index = part(0, 0, BODY);
        for (int i = 4; i <= 255; i++) {
            index[1] = (byte) i;
            reject("A", index);
        }
        links.write("A", part(0, 0, BODY));
        links.abort("A");
        reject("A", part(0, 1, BODY));
        links.write("A", part(0, 0, BODY));
        links.disconnect("A");
        connect("A", 0);
        reject("A", part(0, 1, BODY));
        links.write("A", part(0, 0, OTHER));
        for (int i = 0; i < 3; i++) links.write("A", part(0, i, BODY));
        assert links.write("A", part(0, 3, BODY)).packet.equals(BODY);
        for (int position : new int[] {2, 17}) {
            for (int i = 0; i < 3; i++) links.write("A", part(0, i, BODY));
            byte[] last = part(0, 3, BODY);
            last[position] = position == 2 ? (byte) 0xff : (byte) 'A';
            reject("A", last);
        }
        assert links.next() == null; // No synthetic receipt.
    }

    private String drain(String device, int slot, String expected) {
        StringBuilder packet = new StringBuilder();
        for (int i = 0; i < 4; i++) {
            BleRelayProtocol.Notification<String> n = links.next();
            assert n.device.equals(device) && Arrays.equals(n.value, part(slot, i, expected));
            assert links.next() == null && !links.sent("other", true);
            packet.append(new String(n.value, 2, 16, StandardCharsets.US_ASCII));
            assert links.sent(device, true);
        }
        return packet.toString();
    }

    private void notifications() throws IOException {
        Frame a = Frame.data(0, BODY), b = Frame.data(1, OTHER);
        assert !links.offer(0, a);
        connect("A", 0);
        connect("B", 1);
        connect("desk", 2);
        assert !links.offer(0, b) && !links.offer(1, a) && !links.offer(2, Frame.PING);
        assert !links.offer(3, a) && !links.offer(2, null);
        assert links.offer(2, a) && links.offer(2, b);
        drain("desk", 0, BODY);
        drain("desk", 1, OTHER);
        assert links.offer(0, a) && links.offer(1, b);
        assert links.next().device.equals("A");
        assert links.sent("A", false);
        drain("B", 1, OTHER);
        for (int i = 0; i < 8; i++) assert links.offer(0, a);
        assert !links.offer(0, a) && links.offer(1, b);
        assert links.next().device.equals("A");
        links.disconnect("A");
        connect("A", 0);
        assert links.offer(0, Frame.data(0, OTHER));
        assert links.next() == null && links.sent("A", true);
        drain("B", 1, OTHER);
        drain("A", 0, OTHER);
        assert links.offer(1, b) && links.subscribe("B", false);
        assert links.next() == null && !links.offer(1, b);
        assert links.offer(0, a) && links.next() != null;
        int cancelled = 0;
        for (String subscriber : links.shutdown()) {
            assert !subscriber.equals("B");
            cancelled++;
        }
        assert cancelled == 2 && links.mask() == 0 && !links.sent("A", true) && !links.offer(0, a);
    }

    // Each batch from the Node test starts with three fresh connections.
    private void route(String[] args) throws IOException {
        for (int i = 0; i < DEVICES.length; i++) connect(DEVICES[i], i);
        for (String input : args) {
            String source = DEVICES[input.charAt(0) - '0'];
            int slot = input.charAt(1) - '0';
            String packet = input.substring(2);
            Frame frame = null;
            for (int i = 0; i < 4; i++) frame = links.write(source, part(slot, i, packet));
            int destination = frame.destination(links.port(source));
            assert links.offer(destination, frame);
            String received = drain(DEVICES[destination], slot, packet);
            System.out.println("" + destination + slot + received);
        }
    }

    public static void main(String[] args) throws IOException {
        if (!BleRelayTest.class.desiredAssertionStatus()) throw new AssertionError("Run with -ea");
        if (args.length > 0) {
            new BleRelayTest().route(args);
            return;
        }
        new BleRelayTest().registration();
        new BleRelayTest().assembly();
        new BleRelayTest().notifications();
        System.out.println("OK · porturi, fragmente, notificări, întreruperi și reconectări BLE simulate");
    }
}
