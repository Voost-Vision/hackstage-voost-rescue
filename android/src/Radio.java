package ro.voost.mesh;

// Local WebView bridge. The application uses BLE without Bluetooth bonding.
interface Radio {
    interface Events {
        void status(int mask, int forwarded, String status);
        void packet(int port, int slot, String packet);
        default void trace(String event, String code, Frame frame) {}
        default void signal(int dbm) {}
    }
}
