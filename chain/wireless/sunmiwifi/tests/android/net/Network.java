package android.net;

import java.io.IOException;
import java.net.Socket;
import java.util.function.Consumer;

public final class Network {
    public NetworkCapabilities caps = new NetworkCapabilities();
    public NetworkInfo info = new NetworkInfo();
    public LinkProperties properties = new LinkProperties();
    public Consumer<Socket> onBind;
    public boolean fail;
    public void bindSocket(Socket socket) throws IOException {
        if (socket.isConnected()) throw new AssertionError("Legare după conectare");
        socket.getReuseAddress();
        onBind.accept(socket);
        if (fail) throw new IOException("detalii interne");
    }
}
