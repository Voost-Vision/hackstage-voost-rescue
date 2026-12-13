package ro.voost.lab.route;

import android.bluetooth.BluetoothGatt;
import android.content.Context;
import android.os.Handler;
import java.io.IOException;

/** One foreground run. The main thread serializes the two BLE workers. */
final class Relay implements Radio.Events {
    private final Context context;
    private final Handler main;
    private final Runnable changed;
    private final TraceLog log;
    private final Central next;
    private BleRelay input;
    private Entrance current;
    private byte[] path;
    private boolean closed;

    final Plan plan;
    String upstream = "dial", downstream = "pending", labels = "", entry = "";
    int received, written, replies, notified, drops, dbm;

    Relay(Context context, Plan plan, Handler handler, Runnable changed) {
        this.context = context.getApplicationContext();
        this.plan = plan;
        this.main = handler;
        this.changed = changed;
        log = new TraceLog(context, plan.node, plan.size, plan.mode);
        if (plan.end) {
            upstream = "loop";
            path = plan.root();
            next = null;
        } else if (plan.fixed) {
            next = new Central(context, plan.service(plan.node + 1), this);
        } else {
            next = new Central(context, Plan.ENTRY, this, plan.marker, true,
                    announced -> main.post(() -> { if (!closed) path = announced; }));
        }
    }

    void start() {
        if (next == null) {
            open();
            return;
        }
        log.record("app", "priority", plan.highPriority ? "high" : "normal", -1, null);
        next.start();
    }

    // Called once per outgoing GATT on its worker. No timer or callback to wait for.
    @Override public void connected(BluetoothGatt gatt) {
        if (!plan.highPriority) return;
        trace("priority", "request_high", null);
        String result;
        try {
            result = gatt.requestConnectionPriority(BluetoothGatt.CONNECTION_PRIORITY_HIGH)
                    ? "accepted" : "rejected";
        } catch (RuntimeException | LinkageError unavailable) {
            result = "unavailable";
        }
        trace("priority", result, null);
    }

    void screen(boolean on) {
        if (!closed) log.record("app", "screen", on ? "on" : "off", -1, null);
    }

    void stop() {
        if (closed) return;
        closed = true;
        withdraw();
        if (next != null) next.close();
        log.record("app", "stop", "ok", -1, null);
    }

    private void open() {
        if (input != null || (!plan.fixed && path == null)) return;
        labels = plan.route(path);
        log.record("app", "route", "path_" + labels, -1, null);
        current = new Entrance();
        input = new BleRelay(context, current, plan.service(plan.node), path);
        downstream = "starting";
        input.start();
    }

    private void withdraw() {
        current = null;
        if (input != null) input.close();
        input = null;
        path = null;
        labels = entry = "";
        dbm = 0;
        downstream = "pending";
    }

    @Override public void status(int mask, int count, String state) {
        main.post(() -> {
            if (closed) return;
            upstream = state;
            log.record("out", "status", state, -1, null);
            if ("ready".equals(state)) open();
            else withdraw();
            changed.run();
        });
    }

    @Override public void signal(int value) {
        main.post(() -> {
            if (closed || input == null || value >= 0 || value < -127) return;
            dbm = value;
            log.record("out", "signal", "rssi_" + value, -1, null);
            changed.run();
        });
    }

    @Override public void trace(String event, String code, Frame frame) {
        main.post(() -> { if (!closed) record("out", event, code, frame); });
    }

    private void record(String side, String event, String code, Frame frame) {
        log.record(side, event, code, -1, frame);
        if ("write".equals(event)) written++;
        else if ("notify".equals(event)) notified++;
        else if ("error".equals(event) || "drop".equals(event)) drops++;
        else return;
        changed.run();
    }

    @Override public void packet(int port, int slot, String packet) {
        main.post(() -> {
            if (input == null || closed) return;
            try {
                Frame frame = Frame.data(slot, packet);
                log.record("out", "reply", "ok", port, frame);
                replies++;
                deliver(port, frame);
                changed.run();
            } catch (IOException invalid) {
                record("out", "drop", "invalid", null);
            }
        });
    }

    private void deliver(int destination, Frame frame) {
        if (input.send(destination, frame)) log.record("in", "return", "queued", destination, frame);
        else record("in", "drop", "no_peer_or_full", frame);
    }

    // An old GATT server can still send callbacks after a new route was found.
    private final class Entrance implements BleRelay.Events {
        @Override public void trace(String event, String code, Frame frame) {
            main.post(() -> { if (current == this) record("in", event, code, frame); });
        }

        @Override public void status(int mask, String state) {
            main.post(() -> {
                if (current != this) return;
                downstream = state;
                log.record("in", "status", state, -1, null);
                changed.run();
            });
        }

        @Override public void released(int slot) {
            main.post(() -> {
                if (current != this || next == null) return;
                log.record("in", "release", "freed", slot, null);
                next.releaseSlot(slot);
            });
        }

        @Override public void incoming(int port, Frame frame, boolean fromRelay) {
            main.post(() -> {
                if (current != this) return;
                received++;
                boolean direct = plan.fixed ? plan.node == 1 : !fromRelay;
                String kind = direct ? (labels.length() < plan.size ? "shortcut_" : "entry_") : "via_";
                if (direct) entry = labels;
                log.record("in", "receive", kind + labels, port, frame);
                if (next != null) {
                    log.record("out", "send", "offer", port, frame);
                    next.send(port, frame.slot, frame.packet);
                } else {
                    try {
                        deliver(frame.destination(port), frame);
                    } catch (IOException invalid) {
                        record("in", "drop", "invalid", frame);
                    }
                }
                changed.run();
            });
        }
    }
}
