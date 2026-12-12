package android.net;

import java.util.ArrayList;
import java.util.List;

public final class ConnectivityManager {
    public NetworkInfo wifi = new NetworkInfo();
    public final List<Network> networks = new ArrayList<>();
    public Runnable onProperties = () -> {};
    public NetworkInfo getNetworkInfo(int type) {
        if (type != 1) throw new AssertionError("Tip incorect");
        return wifi;
    }
    public Network[] getAllNetworks() { return networks.toArray(new Network[0]); }
    public NetworkCapabilities getNetworkCapabilities(Network network) { return network.caps; }
    public NetworkInfo getNetworkInfo(Network network) { return network.info; }
    public LinkProperties getLinkProperties(Network network) {
        onProperties.run();
        return network.properties;
    }
}
