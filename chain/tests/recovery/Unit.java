package ro.voost.mesh;

import android.bluetooth.BluetoothDevice;
import android.content.Context;
import sim.PhoneOrTablet;

// Loaded once per Android process. Restarting a service keeps that process alive.
public final class Unit implements PhoneOrTablet {
    private ChainService tablet;
    private Central phone;

    public void start(BluetoothDevice host, int label, boolean echo) {
        if (label > 0) {
            tablet = new ChainService();
            tablet.hardware = host;
            int mode = label == 3 ? ChainService.ROOT_BLE : ChainService.FIND_DESK;
            if (!ChainService.configureAuto(tablet, label, mode, "")) throw new AssertionError("start " + host.name);
            return;
        }
        Context context = new Context();
        context.hardware = host;
        phone = new Central(context, "AB".indexOf(host.name), new Radio.Events() {
            public void status(int mask, int count, String state) { host.log("status " + state); }
            public void packet(int port, int slot, String packet) {
                host.log("packet " + port + " " + slot + " " + packet);
            }
        });
        phone.requireDeskPath(0);
        phone.start();
    }

    public void send(int port, int slot, String packet) { phone.send(port, slot, packet); }
    public void confirmed(int slot, String packet) { phone.confirmed(slot, packet); }
    public void stop() {
        if (tablet != null) ChainService.stop(tablet);
        else phone.close();
    }
}

final class ChainActivity {}
final class T1Recovery {
    static boolean available(Context context) {
        return android.os.Build.VERSION.SDK_INT == 25 && Boolean.getBoolean("tablet.dedicatedT1");
    }
}
final class TraceLog {
    private final BluetoothDevice host;
    TraceLog(ChainService service, int position, int size, String mode) {
        host = service.hardware;
        host.log("start " + mode);
    }
    void record(String side, String event, String code, int port, Frame frame) {
        if (event.equals("receive") || event.equals("return")) host.log(event + " " + frame.slot);
        if (event.equals("error") || event.equals("drop") || code.startsWith("desk_"))
            host.log(event + " " + code);
    }
}

final class NetworkRoute {
    interface Listener {
        void reply(int slot, String packet);
        void status(String state);
    }
    static boolean valid(String origin) { return false; }
    NetworkRoute(String origin, Listener listener) { throw new AssertionError("IP route"); }
    void send(int slot, String packet) { throw new AssertionError("IP send"); }
    void close() {}
}
