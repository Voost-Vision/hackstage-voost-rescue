package android.bluetooth;

import android.os.Looper;
import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.charset.StandardCharsets;
import sim.PhoneOrTablet;

// A and B can only see the first relay. Only the last relay R sees the desk D.
public final class GeoRoute {
    private final BluetoothDevice root = new BluetoothDevice("R", 25);
    private final BluetoothDevice desk = new BluetoothDevice("D", 33);
    private final Mac mac = new Mac(desk);
    private final BluetoothDevice[] phones = new BluetoothDevice[2];
    private final PhoneOrTablet[] clients = new PhoneOrTablet[2];
    private final URL classes;

    private PhoneOrTablet launch(BluetoothDevice host, int label) throws Exception {
        URLClassLoader process = new URLClassLoader(new URL[]{classes});
        PhoneOrTablet app = (PhoneOrTablet) process.loadClass("ro.voost.mesh.Unit").getConstructor().newInstance();
        host.main.run(() -> app.start(host, label, false));
        return app;
    }

    private GeoRoute(URL classes, int depth) throws Exception {
        this.classes = classes;
        if (depth != 1 && depth != 3) throw new IllegalArgumentException("depth");
        desk.join(root, -48);
        desk.main.run(mac::scan);
        launch(root, 3);
        BluetoothDevice first = root;
        for (int label = depth - 1; label > 0; label--) {
            BluetoothDevice next = new BluetoothDevice(label == 2 ? "M" : "L", 25);
            next.join(first, -48);
            launch(next, label);
            first = next;
        }
        for (int slot = 0; slot < 2; slot++) {
            phones[slot] = new BluetoothDevice(slot == 0 ? "A" : "B", 33);
            phones[slot].join(first, -48);
            clients[slot] = launch(phones[slot], 0);
        }
    }

    private void command(String line) {
        String[] parts = line.split(" ");
        switch (parts[0]) {
            case "pause":
                desk.neighbors.remove(root);
                root.neighbors.remove(desk);
                root.server.clients.get(desk).disconnect();
                return;
            case "resume":
                desk.join(root, -48);
                desk.observe(root);
                return;
            case "advance":
                Looper.advance(Long.parseLong(parts[1]));
                System.out.println("end " + Looper.now);
                return;
        }
        int slot = Integer.parseInt(parts[1]);
        String packet = parts[2];
        switch (parts[0]) {
            case "send":
                phones[slot].main.run(() -> clients[slot].send(slot, slot, packet));
                break;
            case "reply":
                desk.main.run(() -> mac.reply(slot, packet));
                break;
            case "confirmed":
                phones[slot].main.run(() -> clients[slot].confirmed(slot, packet));
                break;
            default: throw new IllegalArgumentException(parts[0]);
        }
    }

    public static void main(String[] args) throws Exception {
        GeoRoute route = new GeoRoute(new File(args[0]).toURI().toURL(), Integer.parseInt(args[1]));
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.US_ASCII));
        for (String line; (line = in.readLine()) != null;) route.command(line);
    }
}
