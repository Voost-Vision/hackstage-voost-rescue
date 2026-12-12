package ro.voost.mesh;

import android.content.Context;
import java.util.UUID;

final class Central {
    static Radio.Events events;
    private boolean closed;

    Central(Context context, UUID service, Radio.Events target) { events = target; }
    static java.util.function.Consumer<byte[]> route;
    static int marker;
    static boolean echo;
    Central(Context context, UUID service, Radio.Events target, int self, boolean loop, java.util.function.Consumer<byte[]> publish) {
        this(context, service, target);
        if (!service.toString().startsWith("63c31e00") || self == 0) throw new AssertionError();
        marker = self;
        echo = loop;
        route = publish;
    }
    static void offer(String kind) {
        int root = marker == 1 ? 2 : 1;
        int other = marker == 3 ? 4 : 3;
        java.nio.ByteBuffer p = java.nio.ByteBuffer.allocate("two".equals(kind) ? 13 : 9);
        p.put((byte) ((echo != "mismatch".equals(kind)) ? 0x71 : 0x72));
        p.putInt("cycle".equals(kind) ? marker : root);
        if ("two".equals(kind)) p.putInt(other);
        p.putInt("wrong".equals(kind) ? other : marker);
        route.accept(p.array());
        java.util.Arrays.fill(p.array(), (byte) 0);
    }
    void requireDeskPath(int depth) {
        if (depth != 2 || echo) throw new AssertionError();
        System.out.println("depth " + depth);
    }
    void start() { System.out.println("central start"); }
    void send(int port, int slot, String packet) {
        if (closed) throw new AssertionError("Trimitere după oprire");
        System.out.println("send " + port + " " + slot + " " + packet);
    }
    void releaseSlot(int slot) {
        if (closed) throw new AssertionError("Eliberare după oprire");
        System.out.println("free " + slot);
    }
    public void close() {
        closed = true;
        System.out.println("central close");
    }
}
