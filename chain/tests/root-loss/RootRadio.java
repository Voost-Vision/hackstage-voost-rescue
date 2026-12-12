package android.bluetooth;

import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseSettings;
import android.os.Build;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

// One root and one scenario per JVM. Enabling the controller again does not
// recreate lost registrations. Profile visibility is independent of callbacks.
final class RootRadio {
    static final int SDK = Integer.getInteger("tablet.sdk", 25);
    private static String mode = System.getProperty("radio.mode", "on");
    private static String profile = "normal";
    private static List<BluetoothDevice> frozen;
    private static final List<BluetoothDevice> unrelated = new ArrayList<>();

    static void profile(BluetoothDevice root, String value) {
        profile = value;
        if (value.equals("frozen")) frozen = new ArrayList<>(root.server.clients.keySet());
        if (value.equals("extras")) {
            for (int i = 0; i < 3; i++) unrelated.add(new BluetoothDevice("other" + i, SDK));
            announceConnections(root);
        }
    }

    private static void announceConnections(BluetoothDevice root) {
        BluetoothGattServer server = root.server;
        for (BluetoothDevice other : unrelated) {
            root.callbacks.post(() -> server.callback.onConnectionStateChange(other, 0,
                    BluetoothProfile.STATE_CONNECTED));
        }
    }

    static List<BluetoothDevice> snapshot(BluetoothDevice host, List<BluetoothDevice> connected) {
        if (!host.name.equals("R")) return connected;
        switch (profile) {
            case "error": throw new IllegalStateException("Profile not available");
            case "empty": return Collections.emptyList();
            case "frozen": return new ArrayList<>(frozen);
            case "extras": connected.addAll(unrelated); break;
            case "normal": break;
            default: throw new AssertionError(profile);
        }
        return connected;
    }

    static BluetoothGattServer open(BluetoothDevice host, BluetoothGattServerCallback callback) {
        if (!host.name.equals("R")) return new BluetoothGattServer(host, callback);
        host.log("open");
        if (mode.equals("service") || mode.equals("silent-service") || !enabled()) return null;
        BluetoothGattServer server = new BluetoothGattServer(host, callback);
        announceConnections(host);
        return server;
    }

    private static boolean enabled() {
        return !mode.equals("off") && !mode.equals("silent");
    }

    static boolean isEnabled(BluetoothDevice host) {
        if (!host.name.equals("R")) return true;
        if (Build.VERSION.SDK_INT != SDK) throw new AssertionError("Wrong tablet API");
        host.log("poll " + enabled());
        return enabled();
    }

    static boolean silent(BluetoothDevice host) {
        return host.name.equals("R") && (mode.equals("silent") || mode.equals("silent-service")
                || mode.equals("hidden"));
    }

    static boolean advertiserMissing(BluetoothDevice host) {
        if (!host.name.equals("R") || !mode.equals("advertiser")) return false;
        host.log("advertiser unavailable");
        return true;
    }

    static boolean delayOrReject(BluetoothDevice host, AdvertiseSettings settings, AdvertiseCallback cb) {
        if (!host.name.equals("R")) return false;
        if (mode.equals("reject")) {
            host.log("start rejected");
            host.callbacks.post(() -> cb.onStartFailure(AdvertiseCallback.ADVERTISE_FAILED_INTERNAL_ERROR));
            return true;
        }
        if (mode.equals("late")) {
            // Callback already in transit when this attempt is stopped. It
            // cannot change the controller registration of a newer attempt.
            host.log("start delayed");
            host.callbacks.postDelayed(() -> {
                host.log("late success");
                cb.onStartSuccess(settings);
            }, 16000);
            return true;
        }
        return false;
    }

    static void change(BluetoothDevice root, String action) {
        root.log("radio " + action);
        if (action.equals("on")) {
            mode = "on";
            return;
        }
        // The adapter comes back before one of its BLE facilities is ready.
        if (mode.equals("off") && (action.equals("advertiser") || action.equals("service"))) {
            mode = action;
            return;
        }
        if (!mode.equals("on") || root.server == null || root.advertising == null)
            throw new AssertionError("Root not active before fault");
        mode = action;
        root.stopAdvertising(root.advertising);
        switch (action) {
            case "off": case "silent": case "service": case "silent-service":
                root.server.close();
                return;
            case "advertiser": case "reject": case "late": case "hidden":
                return; // Only advertising failed. GATT and subscriptions survive.
            default: throw new AssertionError(action);
        }
    }
}
