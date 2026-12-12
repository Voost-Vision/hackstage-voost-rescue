package android.net;

public final class NetworkInfo {
    public boolean connected, connecting;
    public boolean isConnected() { return connected; }
    public boolean isConnectedOrConnecting() { return connected || connecting; }
}
