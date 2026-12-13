package android.bluetooth;

import android.os.Handler;
import android.os.Looper;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

// Hypothesis under test: overlapping service discoveries on a restarted
// relay can both finish with status 0 but no usable service, after 5 s.
final class Discovery {
    private static final int WINDOW_MS = 100;
    private static final Set<BluetoothDevice> initial = new HashSet<>(), failed = new HashSet<>();
    private static Discovery waiting;
    private boolean collision;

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
        if (mode == null || !"AB".contains(client.name) || initial.add(client)) {
            worker.postDelayed(success, 1);
            return;
        }
        client.log("discovery " + Looper.now);
        Discovery attempt = new Discovery();
        if (("overlap".equals(mode) || "rotated".equals(mode)) && waiting != null)
            waiting.collision = attempt.collision = true;
        waiting = attempt;
        worker.postDelayed(() -> {
            if (waiting == attempt) waiting = null;
            if (attempt.collision || "persistent".equals(mode) || ("once".equals(mode) && failed.add(client))) {
                worker.postDelayed(() -> {
                    client.log("empty " + Looper.now);
                    empty.run();
                }, 5000 - WINDOW_MS);
            } else success.run();
        }, WINDOW_MS);
    }
}
