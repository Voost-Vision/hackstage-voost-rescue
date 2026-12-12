package android.net;

import java.net.InetAddress;

public final class LinkAddress {
    public InetAddress address;
    public int prefix = 24;
    public InetAddress getAddress() { return address; }
    public int getPrefixLength() { return prefix; }
}
