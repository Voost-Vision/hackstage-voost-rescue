package ro.voost.mesh;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.DhcpInfo;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkInfo;
import android.net.RouteInfo;
import android.net.wifi.SupplicantState;
import android.net.wifi.WifiConfiguration;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.SystemClock;

import java.io.Closeable;
import java.io.IOException;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Proxy;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;

/** One diagnostic session on a dedicated Android 7.1 tablet. Call from a worker thread. */
@SuppressWarnings("deprecation")
public final class LocalWifi implements Closeable {
    private static final int PORT = 38761;
    private static final int TIMEOUT_MS = 2000;
    private static final long RETRY_MS = 15000;

    private final WifiManager wifi;
    private final ConnectivityManager connectivity;
    private final Set<Socket> sockets = new HashSet<>();
    private boolean closed;
    private int profile = -1;
    private String quotedName;
    private long nextAttempt;

    public LocalWifi(Context context) {
        Context app = context.getApplicationContext();
        wifi = (WifiManager) app.getSystemService(Context.WIFI_SERVICE);
        connectivity = (ConnectivityManager) app.getSystemService(Context.CONNECTIVITY_SERVICE);
    }

    /** Request association. DHCP and network selection can complete later. */
    public synchronized void join(String ssid, String pskHex) throws IOException {
        if (closed || profile >= 0) throw unavailable();
        try {
            if (Build.VERSION.SDK_INT != 25 || !validName(ssid) || pskHex == null
                    || !pskHex.matches("[0-9A-Fa-f]{64}")) throw unavailable();

            WifiConfiguration config = new WifiConfiguration();
            config.SSID = "\"" + ssid + "\"";
            config.allowedKeyManagement.set(WifiConfiguration.KeyMgmt.WPA_PSK);
            config.allowedProtocols.set(WifiConfiguration.Protocol.RSN);

            // addNetwork can resolve to an existing configuration on Android 7.
            Set<Integer> existing = new HashSet<>();
            String hex = hexName(ssid);
            for (WifiConfiguration saved : profiles()) {
                if (saved.SSID == null || config.SSID.equals(saved.SSID)
                        || ssid.equals(saved.SSID) || hex.equalsIgnoreCase(saved.SSID)) {
                    throw unavailable();
                }
                existing.add(saved.networkId);
            }
            if (!idle()) throw unavailable();
            config.preSharedKey = pskHex;
            int id = wifi.addNetwork(config);
            if (id < 0 || existing.contains(id)) throw unavailable();
            profile = id;
            quotedName = config.SSID;
            if (!ownsProfile() || !idle()) throw unavailable();
            enable();
        } catch (IOException | RuntimeException failure) {
            close();
            throw unavailable();
        }
    }

    /** The caller closes each returned socket. Closing the session also cancels pending TCP. */
    public Socket connect(int port) throws IOException {
        Socket socket = null;
        try {
            Route route;
            synchronized (this) {
                if (port != PORT) throw unavailable();
                route = currentRoute(true);
                for (Iterator<Socket> it = sockets.iterator(); it.hasNext();) {
                    if (it.next().isClosed()) it.remove();
                }
                socket = new Socket(Proxy.NO_PROXY);
                sockets.add(socket);
                route.network.bindSocket(socket);
            }
            socket.connect(new InetSocketAddress(route.gateway, PORT), TIMEOUT_MS);
            synchronized (this) {
                if (!route.sameAs(currentRoute(false))) throw unavailable();
                return socket;
            }
        } catch (IOException | RuntimeException failure) {
            if (socket != null) {
                synchronized (this) {
                    sockets.remove(socket);
                    discard(socket);
                }
            }
            // Platform exception messages can contain endpoint or configuration details.
            throw unavailable();
        }
    }

    @Override public synchronized void close() {
        closed = true;
        for (Socket socket : sockets) discard(socket);
        sockets.clear();
        try {
            if (profile < 0) return;
            if (ownsProfile() && !wifi.removeNetwork(profile)) return;
            profile = -1;
            quotedName = null;
        } catch (IOException | RuntimeException ignored) {
            // If Android is unavailable, a later close can retry after checking ownership again.
        }
    }

    private static void discard(Socket socket) {
        try {
            socket.close();
        } catch (IOException | RuntimeException ignored) {
            // Continue closing the session without logging platform details.
        }
    }

    private List<WifiConfiguration> profiles() throws IOException {
        List<WifiConfiguration> saved = wifi.getConfiguredNetworks();
        if (saved == null) throw unavailable();
        return saved;
    }

    private boolean ownsProfile() throws IOException {
        for (WifiConfiguration saved : profiles()) {
            if (saved.networkId == profile) {
                return quotedName.equals(saved.SSID)
                        && saved.allowedKeyManagement.get(WifiConfiguration.KeyMgmt.WPA_PSK)
                        && saved.allowedProtocols.get(WifiConfiguration.Protocol.RSN);
            }
        }
        return false;
    }

    private boolean idle() {
        if (!wifi.isWifiEnabled()) return false;
        NetworkInfo link = connectivity.getNetworkInfo(ConnectivityManager.TYPE_WIFI);
        if (link != null && link.isConnectedOrConnecting()) return false;
        WifiInfo info = wifi.getConnectionInfo();
        if (info == null || info.getNetworkId() != -1) return false;
        SupplicantState state = info.getSupplicantState();
        return state == SupplicantState.DISCONNECTED || state == SupplicantState.INACTIVE
                || state == SupplicantState.SCANNING;
    }

    private void enable() throws IOException {
        nextAttempt = SystemClock.elapsedRealtime() + RETRY_MS;
        if (!wifi.enableNetwork(profile, false)) throw unavailable();
    }

    private boolean associated(WifiInfo info) {
        return info != null && info.getNetworkId() == profile
                && info.getSupplicantState() == SupplicantState.COMPLETED
                && quotedName.equals(info.getSSID());
    }

    private Route currentRoute(boolean retry) throws IOException {
        if (closed || profile < 0 || !wifi.isWifiEnabled() || !ownsProfile()) throw unavailable();
        WifiInfo info = wifi.getConnectionInfo();
        if (!associated(info)) {
            if (retry && SystemClock.elapsedRealtime() >= nextAttempt && idle()) enable();
            throw unavailable();
        }
        DhcpInfo dhcp = wifi.getDhcpInfo();
        if (dhcp == null || dhcp.ipAddress != info.getIpAddress()) throw unavailable();
        InetAddress local = ipv4(dhcp.ipAddress);
        InetAddress gateway = ipv4(dhcp.gateway);
        if (!local.isSiteLocalAddress() || !gateway.isSiteLocalAddress()
                || local.equals(gateway)) throw unavailable();

        Network selected = null;
        for (Network network : connectivity.getAllNetworks()) {
            NetworkCapabilities caps = connectivity.getNetworkCapabilities(network);
            if (caps == null || !caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                    || caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) continue;
            NetworkInfo link = connectivity.getNetworkInfo(network);
            if (link == null || !link.isConnected()) continue;
            LinkProperties props = connectivity.getLinkProperties(network);
            if (props == null || !matches(props, local, gateway)) continue;
            if (selected != null) throw unavailable();
            selected = network;
        }
        // WifiManager and ConnectivityManager do not return an atomic snapshot.
        WifiInfo latest = wifi.getConnectionInfo();
        if (selected == null || !associated(latest) || latest.getIpAddress() != dhcp.ipAddress) {
            throw unavailable();
        }
        return new Route(selected, local, gateway);
    }

    private static boolean matches(LinkProperties props, InetAddress local, InetAddress gateway) {
        boolean found = false;
        for (RouteInfo route : props.getRoutes()) {
            if (!route.isDefaultRoute() || !(route.getGateway() instanceof Inet4Address)) continue;
            if (!gateway.equals(route.getGateway())) return false;
            found = true;
        }
        if (!found) return false;
        for (LinkAddress link : props.getLinkAddresses()) {
            if (!local.equals(link.getAddress())) continue;
            int prefix = link.getPrefixLength();
            if (prefix < 1 || prefix > 30) return false;
            int mask = -1 << (32 - prefix);
            int subnet = asInt(local) & mask;
            int peer = asInt(gateway);
            return (peer & mask) == subnet && peer != subnet && peer != (subnet | ~mask);
        }
        return false;
    }

    // DhcpInfo uses the first IPv4 octet in the least significant byte on API 25.
    private static InetAddress ipv4(int value) throws IOException {
        return InetAddress.getByAddress(new byte[] {
                (byte) value, (byte) (value >>> 8), (byte) (value >>> 16), (byte) (value >>> 24)
        });
    }

    private static int asInt(InetAddress address) {
        int value = 0;
        for (byte octet : address.getAddress()) value = (value << 8) | (octet & 255);
        return value;
    }

    private static boolean validName(String name) {
        return name != null && !name.isEmpty() && name.length() <= 32
                && name.indexOf('"') < 0 && name.indexOf('\\') < 0
                && !name.matches("(?s).*\\p{Cc}.*") && !"<unknown ssid>".equals(name)
                && StandardCharsets.UTF_8.newEncoder().canEncode(name)
                && name.getBytes(StandardCharsets.UTF_8).length <= 32;
    }

    private static String hexName(String name) {
        StringBuilder hex = new StringBuilder();
        for (byte b : name.getBytes(StandardCharsets.UTF_8)) {
            hex.append(Character.forDigit((b & 255) >>> 4, 16));
            hex.append(Character.forDigit(b & 15, 16));
        }
        return hex.toString();
    }

    private static IOException unavailable() {
        return new IOException("Legătura Wi-Fi locală nu este disponibilă.");
    }

    private static final class Route {
        final Network network;
        final InetAddress local;
        final InetAddress gateway;

        Route(Network network, InetAddress local, InetAddress gateway) {
            this.network = network;
            this.local = local;
            this.gateway = gateway;
        }

        boolean sameAs(Route other) {
            return network.equals(other.network) && local.equals(other.local)
                    && gateway.equals(other.gateway);
        }
    }
}
