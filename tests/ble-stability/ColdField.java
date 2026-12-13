package android.bluetooth;

import android.os.Looper;
import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.net.URL;
import java.net.URLClassLoader;
import java.util.HashMap;
import java.util.Map;
import sim.PhoneOrTablet;

// Separate process state for each Android terminal, including the desk.
// The relay and desk have already registered when both SOS timers start.
public final class ColdField {
    private final Map<String, BluetoothDevice> devices = new HashMap<>();
    private final Map<String, PhoneOrTablet> apps = new HashMap<>();

    private ColdField(URL classes) throws Exception {
        String nodes = Boolean.getBoolean("solo") ? "LDB" : "LDAB";
        for (String id : nodes.split("")) {
            BluetoothDevice device = new BluetoothDevice(id, "AB".contains(id) ? Fault.PHONE : Fault.TABLET);
            devices.put(id, device);
            URLClassLoader loader = new URLClassLoader(new URL[]{classes});
            apps.put(id, (PhoneOrTablet) loader.loadClass("ro.voost.mesh.Unit").getConstructor().newInstance());
            if (!id.equals("L")) device.join(devices.get("L"), -48);
        }
        start("L", 3, 0); // ROOT_BLE
        start("D", 0, 0);
        Looper.advance(1000);
        Discovery.origin = Looper.now;
        int skew = Integer.getInteger("skew", 0);
        if (devices.containsKey("A")) start("A", 0, Math.max(0, -skew));
        start("B", 0, Math.max(0, skew));
    }

    private void start(String id, int label, int delay) {
        BluetoothDevice host = devices.get(id);
        host.callbacks.postDelayed(() -> apps.get(id).start(host, label, false), delay);
    }

    private void command(String line) {
        String[] parts = line.split(" ");
        String id = parts[1];
        if ("advance".equals(parts[0])) {
            Looper.advance(Long.parseLong(id));
            return;
        }
        PhoneOrTablet app = apps.get(id);
        int slot = "AB".indexOf(id);
        devices.get(id).main.run(() -> {
            switch (parts[0]) {
                case "stop": app.stop(); break;
                case "send": app.send(slot, slot, parts[2]); break;
                case "reply": app.send(2, Integer.parseInt(parts[2]), parts[3]); break;
                case "confirmed": app.confirmed(slot, parts[2]); break;
                default: throw new AssertionError(line);
            }
        });
    }

    public static void main(String[] args) throws Exception {
        ColdField field = new ColdField(new File(args[0]).toURI().toURL());
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, "UTF-8"));
        for (String line; (line = in.readLine()) != null;) {
            for (String command : line.split(",")) field.command(command);
            System.out.println("end " + (Looper.now - Discovery.origin));
        }
    }
}
