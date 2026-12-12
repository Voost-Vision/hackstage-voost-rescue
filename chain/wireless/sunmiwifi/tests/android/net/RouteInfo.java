package android.net;

import java.net.InetAddress;

public final class RouteInfo {
    public InetAddress gateway;
    public boolean primary = true;
    public boolean isDefaultRoute() { return primary; }
    public InetAddress getGateway() { return gateway; }
}
