package ro.voost.mesh;

final class NetworkRoute {
    interface Listener {
        void reply(int slot, String packet);
        void status(String state);
    }

    static boolean valid(String endpoint) { return ChainService.USB.equals(endpoint); }
    NetworkRoute(String endpoint, Listener listener) { System.out.println("net start"); }
    void send(int slot, String packet) { System.out.println("net send " + slot + " " + packet); }
    public void close() { System.out.println("net close"); }
}
