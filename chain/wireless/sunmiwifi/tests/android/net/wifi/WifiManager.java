package android.net.wifi;

import android.net.DhcpInfo;
import java.util.ArrayList;
import java.util.List;

public final class WifiManager {
    public final List<WifiConfiguration> profiles = new ArrayList<>();
    public WifiInfo info = new WifiInfo();
    public DhcpInfo dhcp;
    public boolean on = true, readable = true, enable = true, remove = true;
    public int adds, enables, removals;
    public int nextId = 12;
    public Runnable afterAdd = () -> {};
    public Runnable onEnable = () -> {};
    public String expectedKey;

    public boolean isWifiEnabled() { return on; }
    public WifiInfo getConnectionInfo() { return info; }
    public DhcpInfo getDhcpInfo() { return dhcp; }
    public List<WifiConfiguration> getConfiguredNetworks() {
        return readable ? new ArrayList<>(profiles) : null;
    }
    public int addNetwork(WifiConfiguration config) {
        adds++;
        if (config.networkId != -1 || !expectedKey.equals(config.preSharedKey)
                || !config.allowedKeyManagement.get(1) || config.allowedKeyManagement.cardinality() != 1
                || !config.allowedProtocols.get(1) || config.allowedProtocols.cardinality() != 1) {
            throw new AssertionError("Configurare WPA2 invalidă");
        }
        if (nextId < 0 || profiles.stream().anyMatch(p -> p.networkId == nextId)) return nextId;
        WifiConfiguration saved = new WifiConfiguration();
        saved.networkId = nextId;
        saved.SSID = config.SSID;
        saved.allowedKeyManagement.or(config.allowedKeyManagement);
        saved.allowedProtocols.or(config.allowedProtocols);
        profiles.add(saved);
        afterAdd.run();
        return nextId;
    }
    public boolean enableNetwork(int id, boolean disableOthers) {
        if (disableOthers || id != nextId) throw new AssertionError("Activare incorectă");
        enables++;
        onEnable.run();
        return enable;
    }
    public boolean removeNetwork(int id) {
        if (id != nextId) throw new AssertionError("Ștergere incorectă");
        removals++;
        return remove && profiles.removeIf(p -> p.networkId == id);
    }
}
