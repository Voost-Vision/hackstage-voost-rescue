package ro.voost.mesh;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

// JVM exercise of exactly the bytes passed to and from Android GATT.
public final class CentralTest {
    private static final String A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789==";
    private static final String B = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ01234567+/==";

    private static CentralChannel registered(int role) {
        CentralChannel channel = new CentralChannel(role);
        assert Arrays.equals(channel.registration(), new byte[] { (byte) 0xf0, (byte) role });
        assert !channel.ready();
        assert channel.offer(role, role == 1 ? 1 : 0, A) == null;
        assert channel.notification(part(0, 0, A)) == null;
        byte[] first = channel.written();
        assert first == null && channel.ready();
        return channel;
    }

    private static byte[] part(int slot, int index, String packet) {
        byte[] value = new byte[18];
        value[0] = (byte) slot;
        value[1] = (byte) index;
        System.arraycopy(packet.getBytes(StandardCharsets.US_ASCII), index * 16, value, 2, 16);
        return value;
    }

    private static void writes() {
        CentralChannel desk = registered(2);
        assert desk.offer(0, 0, A) == null;
        assert desk.offer(2, 2, A) == null;
        assert desk.offer(2, 0, A.substring(1)) == null;
        assert desk.offer(2, 0, null) == null;
        byte[] value = desk.offer(2, 0, A);
        assert desk.offer(2, 1, B) == null;
        for (int slot = 0; slot < 2; slot++) {
            for (int i = 0; i < 4; i++) {
                assert Arrays.equals(value, part(slot, i, slot == 0 ? A : B));
                value = desk.written();
            }
        }
        assert value == null;
        CentralChannel phone = registered(1);
        assert phone.offer(1, 0, A) == null;
        assert phone.offer(0, 0, A) == null;
        assert phone.offer(1, 1, B) != null;
        for (int i = 0; i < 20; i++) assert phone.offer(1, 1, A) == null;
        int count = 1;
        while (phone.written() != null) count++;
        assert count == 8 * 4;
    }

    private static void notifications() {
        CentralChannel desk = registered(2);
        byte[] wrongIndex = part(0, 1, A);
        wrongIndex[1] = -1;
        for (byte[] bad : new byte[][] { null, new byte[17], new byte[19], wrongIndex,
                part(1, 1, A), part(0, 2, A) }) {
            assert desk.notification(part(0, 0, A)) == null;
            assert desk.notification(bad) == null;
            for (int i = 1; i < 4; i++) assert desk.notification(part(0, i, A)) == null;
        }
        for (int i : new int[] { 0, 1, 1, 2, 3 }) assert desk.notification(part(0, i, A)) == null;
        for (int i = 0; i < 4; i++) assert desk.notification(part(2, i, A)) == null;
        for (int i = 0; i < 4; i++) {
            byte[] corrupt = part(0, i, A);
            if (i == 1) corrupt[5] = (byte) 0xff;
            assert desk.notification(corrupt) == null;
        }
        assert desk.notification(part(0, 0, A)) == null;
        for (int i = 0; i < 3; i++) assert desk.notification(part(1, i, B)) == null;
        Frame frame = desk.notification(part(1, 3, B));
        assert frame.slot == 1 && B.equals(frame.packet);
        assert desk.notification(part(1, 3, B)) == null;

        // A new connection cannot complete the previous partial message.
        assert desk.notification(part(0, 0, A)) == null;
        desk = registered(2);
        for (int i = 1; i < 4; i++) assert desk.notification(part(0, i, A)) == null;
        for (int slot = 0; slot < 2; slot++) {
            CentralChannel other = registered(1 - slot);
            for (int i = 0; i < 4; i++) assert other.notification(part(slot, i, A)) == null;
        }
    }

    // The test relay copies each fragment to the selected terminal unchanged.
    private static void transfer(int from, int to, int slot, String packet) {
        CentralChannel sender = registered(from);
        CentralChannel receiver = registered(to);
        byte[] value = sender.offer(from, slot, packet);
        Frame frame = null;
        for (int i = 0; i < 4; i++) {
            assert Arrays.equals(value, part(slot, i, packet));
            frame = receiver.notification(value);
            if (i < 3) assert frame == null;
            value = sender.written();
        }
        assert value == null;
        if (frame != null) {
            assert frame.slot == slot;
            System.out.print(frame.packet);
        }
    }

    public static void main(String[] args) {
        if (!CentralTest.class.desiredAssertionStatus()) throw new AssertionError("Folosește -ea");
        if (args.length == 0) {
            writes();
            notifications();
            System.out.println("OK · roluri, ordine, capacitate, discontinuități, reconectare");
        } else {
            transfer(Integer.parseInt(args[0]), Integer.parseInt(args[1]), Integer.parseInt(args[2]), args[3]);
        }
    }
}
