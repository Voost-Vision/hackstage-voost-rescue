package android.bluetooth;

import android.os.Handler;
import android.os.Looper;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

// Hypothesis under test: overlapping service discoveries on the same
// relay can both finish with status 0 but no usable service, after 5 s.
final class Discovery {
    private static final boolean COLD = Boolean.getBoolean("cold");
    private static final int WINDOW_MS = COLD ? 500 : 100;
    static long origin;
    private static final Set<BluetoothDevice> initial = new HashSet<>();
    private static final Map<BluetoothDevice, Integer> attempts = new HashMap<>();
    private static Discovery waiting;
    private boolean collision;

    // The new client-side handle still connects to the same GATT server.
    // The desk stays online throughout, including when only B sees a change.
    static BluetoothDevice visible(BluetoothDevice client, BluetoothDevice peer) {
        if (!COLD || !System.getProperty("rotate", "").contains(client.name)) return peer;
        BluetoothDevice handle = new BluetoothDevice(peer.name, Fault.TABLET);
        handle.radio = peer;
        return handle;
    }

    // Keep the relay's process and neighbours. Android reports a different
    // BluetoothDevice after the service has restarted.
    static void restart(Map<String, BluetoothDevice> devices) {
        if (Looper.now == 0 || !"rotated".equals(System.getProperty("discovery"))) return;
        BluetoothDevice fresh = new BluetoothDevice("L", Fault.TABLET);
        BluetoothDevice old = devices.put("L", fresh);
        old.neighbors.forEach((neighbor, rssi) -> {
            neighbor.neighbors.remove(old);
            fresh.join(neighbor, rssi);
        });
        fresh.log("rotated");
    }

    static void start(BluetoothDevice client, Handler worker, Runnable success, Runnable empty) {
        String mode = System.getProperty("discovery");
        if (mode == null || !"AB".contains(client.name) || (!COLD && initial.add(client))) {
            worker.postDelayed(success, 1);
            return;
        }
        long start = Looper.now - origin;
        client.log("discovery " + start);
        int forced = "once".equals(mode) ? 1 : "three".equals(mode) ? 3 : 0;
        int number = attempts.merge(client, 1, Integer::sum);
        Discovery attempt = new Discovery();
        if (("overlap".equals(mode) || "rotated".equals(mode)) && waiting != null)
            waiting.collision = attempt.collision = true;
        waiting = attempt;
        worker.postDelayed(() -> {
            if (waiting == attempt) waiting = null;
            if (attempt.collision || "persistent".equals(mode) || number <= forced
                    || ("outage".equals(mode) && start < 30000)) {
                worker.postDelayed(() -> {
                    client.log("empty " + (Looper.now - origin));
                    empty.run();
                }, 5000 - WINDOW_MS);
            } else success.run();
        }, WINDOW_MS);
    }
}
