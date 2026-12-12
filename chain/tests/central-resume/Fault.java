package android.bluetooth;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

// Profile snapshots follow the connections in the radio, independently
// of Android callbacks. Faults belong to the old GATT object only.
final class Fault {
    static final int TABLET = Integer.getInteger("tablet", 25);
    static final int PHONE = Integer.getInteger("phone", 33);
    private static String snapshot = "normal";
    private static String target = "";

    static List<BluetoothDevice> connections(BluetoothDevice host) {
        if (target.equals(host.name)) {
            if ("empty".equals(snapshot)) return Collections.emptyList();
            if ("error".equals(snapshot)) throw new IllegalStateException("profile unavailable");
        }
        List<BluetoothDevice> parents = new ArrayList<>();
        for (BluetoothDevice peer : host.neighbors.keySet())
            if (peer.server != null && peer.server.clients.containsKey(host)) parents.add(peer);
        return parents;
    }

    static void change(Map<String, BluetoothDevice> devices, String edge, String mode) {
        BluetoothDevice child = devices.get(edge.substring(0, 1));
        BluetoothDevice parent = devices.get(edge.substring(1));
        if ("shortcut".equals(mode)) {
            child.join(parent, -55);
            child.observe(parent);
            parent.observe(child);
            return;
        }
        BluetoothGatt link = parent.server.clients.get(child);
        if (link == null) throw new AssertionError("Missing GATT for " + edge);
        switch (mode) {
            case "gone":
                link.skipDisconnect = true;
                link.disconnect();
                break;
            case "ack": link.skipWrite = true; break;
            case "descriptor":
                link.lostSubscription = true;
                link.lateDescriptor = true;
                break;
            case "subscription": link.lostSubscription = true; break;
            case "mute": link.mute = true; break;
            case "normal": case "empty": case "error":
                target = child.name;
                snapshot = mode;
                break;
            default: throw new AssertionError(mode);
        }
    }
}
