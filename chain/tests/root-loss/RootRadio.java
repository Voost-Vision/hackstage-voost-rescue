package android.bluetooth;

import android.os.Build;

// One root and one scenario per JVM. Only the simulated controller changes.
// Enabling it again does not recreate the registrations lost with the service.
final class RootRadio {
    private static String mode = "on";

    static boolean gattAvailable(BluetoothDevice host) {
        return !host.name.equals("R") || mode.equals("on") || mode.equals("advertiser");
    }

    static boolean isEnabled(BluetoothDevice host) {
        if (!host.name.equals("R")) return true;
        if (Build.VERSION.SDK_INT != 25) throw new AssertionError("Expected API 25");
        boolean enabled = !mode.equals("off") && !mode.equals("silent");
        host.log("poll " + enabled);
        return enabled;
    }

    static boolean silent(BluetoothDevice host) {
        return host.name.equals("R") && mode.equals("silent");
    }

    static boolean advertiserMissing(BluetoothDevice host) {
        return host.name.equals("R") && mode.equals("advertiser");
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
        if (!action.equals("off") && !action.equals("silent") && !action.equals("service"))
            throw new AssertionError(action);
        mode = action;
        root.stopAdvertising(root.advertising);
        root.server.close(); // Drop both client links. Optionally omit only the server callbacks.
    }
}
