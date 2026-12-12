package ro.voost.mesh;

import android.bluetooth.BluetoothDevice;
import android.content.Context;
import sim.PhoneOrTablet;

public final class DeviceApp implements PhoneOrTablet {
    private ChainService service;
    private Central phone;

    public void start(BluetoothDevice host, int label, boolean echo) {
        if (label != 0) {
            service = new ChainService();
            service.hardware = host;
            int mode = echo ? ChainService.FIND_ECHO : ChainService.FIND_DESK;
            boolean root = host.name.equals("R");
            if (!ChainService.configureAuto(service, label, root ? ChainService.ROOT : mode,
                    root && !echo ? ChainService.USB : "")) throw new AssertionError("configureAuto");
            return;
        }

        Context context = new Context();
        context.hardware = host;
        int role = echo ? Frame.COMBINED : host.name.equals("A") ? 0 : 1;
        phone = new Central(context, role, new Radio.Events() {
            @Override public void status(int mask, int count, String state) { host.log("status " + state); }
            @Override public void packet(int port, int slot, String packet) {
                host.log("packet " + port + " " + slot + " " + packet);
            }
        });
        if (!echo) phone.requireDeskPath(0);
        phone.start();
    }

    public void send(int port, int slot, String packet) {
        if (service != null) NetworkRoute.reply(slot, packet);
        else phone.send(port, slot, packet);
    }
    public void confirmed(int slot, String packet) { phone.confirmed(slot, packet); }
    public void stop() {
        if (service == null) phone.close();
        else ChainService.stop(service);
    }
}

// Screen and journal stay in memory. Forward observations, never radio decisions.
final class ChainActivity {}
final class T1Recovery {
    static boolean available(Context context) { return false; }
}
final class TraceLog {
    private final BluetoothDevice host;
    TraceLog(ChainService service, int position, int size, String mode) {
        host = service.hardware;
        host.log("start " + position + " " + mode);
    }
    void record(String side, String event, String code, int port, Frame frame) {
        if (event.equals("receive") || event.equals("return")) host.log(event + " " + port + " " + frame.slot);
        if (event.equals("route") || event.equals("error") || event.equals("drop"))
            host.log(event + " " + code);
    }
}

// Only the optional IP leg is bridged directly to the real JS desk.
final class NetworkRoute {
    interface Listener {
        void reply(int slot, String packet);
        void status(String state);
    }
    private static Listener listener;
    static boolean valid(String origin) { return ChainService.USB.equals(origin); }
    NetworkRoute(String origin, Listener target) {
        if (!valid(origin)) throw new AssertionError("Unexpected origin");
        listener = target;
    }
    void close() { listener = null; }
    void send(int slot, String packet) { System.out.println("R packet 2 " + slot + " " + packet); }
    static void reply(int slot, String packet) { listener.reply(slot, packet); }
}
