package android.net.wifi;

import java.util.BitSet;

public final class WifiConfiguration {
    public int networkId = -1;
    public String SSID;
    public String preSharedKey;
    public BitSet allowedKeyManagement = new BitSet();
    public BitSet allowedProtocols = new BitSet();
}
