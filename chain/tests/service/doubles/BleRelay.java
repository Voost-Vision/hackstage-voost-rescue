package ro.voost.mesh;

import android.content.Context;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

final class BleRelay {
    interface Events {
        void incoming(int port, Frame frame);
        default void released(int slot) {}
        default void deskContact(boolean registration) {}
        default void deskTraffic() {}
        default void deskInspection(boolean presentAndIdle) {}
        void status(int mask, String state);
        default void trace(String event, String code, Frame frame) {}
    }

    // Keep callbacks after close to inject late events from a specific peripheral.
    static final List<Events> started = new ArrayList<>();
    interface Quiet { boolean stillQuiet(); }
    static int renewals;
    static Runnable beforeRenew;
    void renewDeskDiscovery(Quiet guard) {
        if (beforeRenew != null) beforeRenew.run();
        if (!closed && guard.stillQuiet()) renewals++;
    }
    private final Events events;
    private int id;
    private boolean closed;

    BleRelay(Context context, Events events, UUID service) { this.events = events; }

    BleRelay(Context context, Events events, UUID service, byte[] path, boolean deskHere) {
        this(context, events, service);
        if (deskHere && (path.length != 5 || path[0] != 0x72)) throw new AssertionError();
        if (!service.toString().startsWith("63c31e00") || (path.length != 5 && path.length != 9 && path.length != 13))
            throw new AssertionError();
        System.out.println("path " + path[0] + " " + (path.length - 1) / 4);
    }

    void start() {
        if (closed) throw new AssertionError("Repornire pe periferic închis");
        if (id == 0) {
            started.add(events);
            id = started.size();
        }
        // Count every call, even when the real worker would ignore a second start.
        System.out.println("open " + id);
    }

    boolean send(int port, Frame frame) {
        if (closed || id == 0) throw new AssertionError("Retur pe periferic inactiv");
        System.out.println("return " + id + " " + port + " " + frame.slot + " " + frame.packet);
        return true;
    }

    public void close() {
        closed = true;
        System.out.println("close " + id);
    }
}
