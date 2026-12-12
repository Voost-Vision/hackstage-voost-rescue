package sim;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.le.*;
import android.os.*;
import java.io.*;
import java.net.*;
import java.util.*;

public final class Driver implements AutoCloseable {
    private final Map<String, BluetoothDevice> devices = new LinkedHashMap<>();
    private final Map<String, PhoneOrTablet> apps = new LinkedHashMap<>();
    private final List<URLClassLoader> loaders = new ArrayList<>();
    private final boolean echo;
    private final String labels;

    private Driver(URL classes, String[] setup) throws Exception {
        Looper.reset();
        echo = setup[1].equals("echo");
        labels = setup[2];
        int direct = Integer.parseInt(setup[3]);
        BluetoothDevice other = new BluetoothDevice("X", 33);
        AdvertiseData unrelated = new AdvertiseData.Builder().addServiceUuid(new ParcelUuid(
            UUID.fromString("ce809529-65ec-4c64-b038-f57108fcf1d5"))).build();
        other.advertise(new AdvertiseSettings.Builder().setConnectable(true).build(),
                unrelated, null, new AdvertiseCallback() {});

        for (String name : (echo ? "LMRP" : "LMRAB").split("")) {
            BluetoothDevice device = new BluetoothDevice(name, "LMR".contains(name) ? 25 : 33);
            device.join(other, -20);
            devices.put(name, device);
            // Keep ChainService.current and Central.SCANS isolated as on separate devices.
            URLClassLoader loader = new URLClassLoader(new URL[]{classes}, Driver.class.getClassLoader());
            loaders.add(loader);
            apps.put(name, (PhoneOrTablet)loader.loadClass("ro.voost.mesh.DeviceApp").getConstructor().newInstance());
        }
        BluetoothDevice left = devices.get("L"), middle = devices.get("M"), root = devices.get("R");
        if (direct < 0 && setup[4].equals("first")) left.join(root, direct);
        left.join(middle, -45);
        middle.join(root, -50);
        if (direct < 0 && setup[4].equals("last")) left.join(root, direct);
        for (String key : (echo ? "P" : "AB").split("")) devices.get(key).join(left, -40);
    }

    private void command(String[] cmd) {
        if (cmd[0].equals("advance")) {
            Looper.advance(Long.parseLong(cmd[1]));
            return;
        }
        BluetoothDevice device = devices.get(cmd[1]);
        PhoneOrTablet app = apps.get(cmd[1]);
        device.main.run(() -> {
            switch (cmd[0]) {
                case "start":
                    int index = "LMR".indexOf(device.name);
                    app.start(device, index < 0 ? 0 : labels.charAt(index) - '0', echo);
                    break;
                case "stop": app.stop(); break;
                case "send": app.send(Integer.parseInt(cmd[2]), Integer.parseInt(cmd[3]), cmd[4]); break;
                case "confirmed": app.confirmed(Integer.parseInt(cmd[2]), cmd[3]); break;
                case "hide": device.hideResponse = true; break;
                case "show":
                    device.hideResponse = false;
                    device.observe(devices.get("R"));
                    break;
                default: throw new AssertionError(cmd[0]);
            }
        });
    }

    public void close() throws IOException {
        Looper.reset();
        for (URLClassLoader loader : loaders) loader.close();
    }

    // One command batch in, observed callbacks out. The driver has no API to
    // inject a path, signal "ready", hand a frame to a relay or choose a peer.
    public static void main(String[] args) throws Exception {
        URL classes = new File(args[0]).toURI().toURL();
        BufferedReader reader = new BufferedReader(new InputStreamReader(System.in, "UTF-8"));
        Driver driver = null;
        try {
            for (String line; (line = reader.readLine()) != null;) {
                for (String command : line.split(",")) {
                    String[] cmd = command.split(" ");
                    if (cmd[0].equals("new")) {
                        if (driver != null) driver.close();
                        driver = new Driver(classes, cmd);
                    } else driver.command(cmd);
                }
                Looper.advance(0);
                System.out.println("end " + Looper.now);
            }
        } finally {
            if (driver != null) driver.close();
        }
    }
}
