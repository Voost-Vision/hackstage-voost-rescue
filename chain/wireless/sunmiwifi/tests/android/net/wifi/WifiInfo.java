package android.net.wifi;

public final class WifiInfo {
    public int id = -1;
    public String ssid;
    public int address;
    public SupplicantState state = SupplicantState.DISCONNECTED;

    public int getNetworkId() { return id; }
    public String getSSID() { return ssid; }
    public int getIpAddress() { return address; }
    public SupplicantState getSupplicantState() { return state; }
}
