package ro.voost.mesh;

import android.content.Context;
import java.util.UUID;

final class Central {
    static Radio.Events events;
    private boolean closed;

    Central(Context context, UUID service, Radio.Events target) { events = target; }
    void start() { System.out.println("central start"); }
    void send(int port, int slot, String packet) {
        if (closed) throw new AssertionError("Trimitere după oprire");
        System.out.println("send " + port + " " + slot + " " + packet);
    }
    public void close() {
        closed = true;
        System.out.println("central close");
    }
}
