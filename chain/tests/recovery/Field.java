package android.bluetooth;

import android.os.Looper;
import java.io.*;
import java.net.*;
import java.util.*;
import sim.PhoneOrTablet;

public final class Field {
    private final Map<String, BluetoothDevice> devices = new HashMap<>();
    private final Map<String, PhoneOrTablet> apps = new HashMap<>();
    private final Mac mac;

    private Field(URL classes) throws Exception {
        for (String id : "LMRABD".split("")) {
            BluetoothDevice device = new BluetoothDevice(id, "LMR".contains(id) ? 25 : 33);
            devices.put(id, device);
            if (id.equals("D")) continue;
            URLClassLoader loader = new URLClassLoader(new URL[]{classes});
            PhoneOrTablet app = (PhoneOrTablet)loader.loadClass("ro.voost.mesh.Unit").getConstructor().newInstance();
            apps.put(id, app);
        }
        mac = new Mac(devices.get("D"));
        for (String edge : new String[]{"AL", "BL", "LM", "MR", "DR"}) connect(edge, true);
        devices.get("D").main.run(mac::scan);
        for (String id : "RMLAB".split("")) command("start " + id);
    }

    // Only change visibility and close the affected simulated GATT connection.
    // Reconnection, registration and advertising belong to the applications.
    private void connect(String edge, boolean visible) {
        BluetoothDevice child = devices.get(edge.substring(0, 1));
        BluetoothDevice parent = devices.get(edge.substring(1));
        if (visible) {
            child.join(parent, -48);
            child.observe(parent);
            parent.observe(child);
        } else {
            child.neighbors.remove(parent);
            parent.neighbors.remove(child);
            BluetoothGatt link = parent.server.clients.get(child);
            if (link == null) throw new AssertionError("No link " + edge);
            link.disconnect();
        }
    }

    private void command(String line) {
        String[] parts = line.split(" ");
        String id = parts[1];
        switch (parts[0]) {
            case "advance": Looper.advance(Long.parseLong(id)); return;
            case "cut": connect(id, false); return;
            case "restore": connect(id, true); return;
        }
        BluetoothDevice device = devices.get(id);
        PhoneOrTablet app = apps.get(id);
        device.main.run(() -> {
            switch (parts[0]) {
                case "start": app.start(device, "LMR".indexOf(id) + 1, false); break;
                case "stop": app.stop(); break;
                case "reply": mac.reply(Integer.parseInt(parts[2]), parts[3]); break;
                case "send":
                    int slot = "AB".indexOf(id);
                    app.send(slot, slot, parts[2]);
                    break;
                case "confirmed": app.confirmed("AB".indexOf(id), parts[2]); break;
                default: throw new AssertionError(line);
            }
        });
    }

    public static void main(String[] args) throws Exception {
        Field field = new Field(new File(args[0]).toURI().toURL());
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, "UTF-8"));
        for (String line; (line = in.readLine()) != null;) {
            for (String command : line.split(",")) field.command(command);
            Looper.advance(0);
            System.out.println("end " + Looper.now);
        }
    }
}
