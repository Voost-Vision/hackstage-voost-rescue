package android.bluetooth;

// A change concerns just L and one neighbor. R and M keep their own link.
// Zero means an explicit cut in the fixture, never an RSSI threshold.
public final class Mobility {
    public static void update(BluetoothDevice left, BluetoothDevice peer, int sample) {
        if (sample == 0) {
            left.neighbors.remove(peer);
            peer.neighbors.remove(left);
            if (peer.server != null) peer.server.cancelConnection(left);
        } else {
            left.join(peer, sample);
            left.observe(peer);
        }
    }
}
