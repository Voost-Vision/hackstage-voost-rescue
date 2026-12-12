package ro.voost.mesh;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.DhcpInfo;
import android.net.LinkAddress;
import android.net.Network;
import android.net.RouteInfo;
import android.net.wifi.SupplicantState;
import android.net.wifi.WifiConfiguration;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.SystemClock;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.SocketAddress;
import java.net.SocketImpl;
import java.util.Collections;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

public final class LocalWifiTest {
    private static final String NAME = "Probă-locală";
    private static final String KEY = String.join("", Collections.nCopies(8, "aBcD0123"));
    private static final int PORT = 38761;
    private static int attempts;
    private static FakeTcp tcp;

    private interface Operation { void run() throws IOException; }

    private static void check(boolean ok) {
        if (!ok) throw new AssertionError();
    }

    private static void refused(Operation attempt) {
        try {
            attempt.run();
            throw new AssertionError("Operație acceptată");
        } catch (IOException expected) {
            check("Legătura Wi-Fi locală nu este disponibilă.".equals(expected.getMessage()));
            check(expected.getCause() == null && expected.getSuppressed().length == 0);
        }
    }

    // Installed before any test socket is constructed. No native TCP implementation is used.
    private static final class FakeTcp extends SocketImpl {
        Rig bound;
        boolean closed;
        @Override protected void create(boolean stream) { check(stream); }
        @Override public Object getOption(int id) { return false; }
        @Override public void setOption(int id, Object value) { throw new AssertionError(); }
        @Override protected void connect(SocketAddress endpoint, int timeout) throws IOException {
            check(!closed && bound != null && timeout > 0 && timeout <= 2500);
            InetSocketAddress target = (InetSocketAddress) endpoint;
            check(!target.isUnresolved() && target.getPort() == PORT);
            check(target.getAddress().equals(bound.gateway));
            attempts++;
            bound.duringConnect.run();
        }
        @Override protected void close() { closed = true; }
        @Override protected void connect(String host, int port) { throw new AssertionError(); }
        @Override protected void connect(InetAddress host, int port) { throw new AssertionError(); }
        @Override protected void bind(InetAddress host, int port) { throw new AssertionError(); }
        @Override protected void listen(int n) { throw new AssertionError(); }
        @Override protected void accept(SocketImpl s) { throw new AssertionError(); }
        @Override protected InputStream getInputStream() { throw new AssertionError(); }
        @Override protected OutputStream getOutputStream() { throw new AssertionError(); }
        @Override protected int available() { throw new AssertionError(); }
        @Override protected void sendUrgentData(int value) { throw new AssertionError(); }
    }

    private static final class Rig extends Context {
        final WifiManager wifi = new WifiManager();
        final ConnectivityManager links = new ConnectivityManager();
        final LocalWifi session = new LocalWifi(this);
        final LinkAddress local = new LinkAddress();
        final RouteInfo route = new RouteInfo();
        final Network network = new Network();
        InetAddress gateway;
        Operation duringConnect = () -> {};
        int binds;

        Rig() {
            wifi.expectedKey = KEY;
            network.onBind = socket -> {
                check(!socket.isClosed() && tcp.bound == null);
                tcp.bound = this;
                binds++;
            };
        }

        @Override public Object getSystemService(String service) {
            if ("wifi".equals(service)) return wifi;
            if ("connectivity".equals(service)) return links;
            throw new AssertionError();
        }

        void join() throws IOException {
            session.join(NAME, KEY);
            check(wifi.adds == 1 && wifi.enables == 1);
            check(("\"" + NAME + "\"").equals(wifi.profiles.get(wifi.profiles.size() - 1).SSID));
        }

        void ready() throws IOException {
            wifi.info.id = wifi.nextId;
            wifi.info.ssid = "\"" + NAME + "\"";
            wifi.info.state = SupplicantState.COMPLETED;
            wifi.dhcp = new DhcpInfo();
            wifi.info.address = wifi.dhcp.ipAddress = 0x170713ac;
            wifi.dhcp.gateway = 0x810713ac;
            local.address = InetAddress.getByAddress(new byte[] { -84, 19, 7, 23 });
            gateway = route.gateway = InetAddress.getByAddress(new byte[] { -84, 19, 7, -127 });
            network.properties.addresses.add(local);
            network.properties.routes.add(route);
            network.caps.transports.add(1);
            links.wifi.connected = network.info.connected = true;
            links.networks.add(network);
        }

        WifiConfiguration previous(String name) {
            WifiConfiguration saved = new WifiConfiguration();
            saved.SSID = name;
            saved.networkId = 7;
            wifi.profiles.add(saved);
            return saved;
        }

        void noTcp() {
            int before = attempts;
            refused(() -> session.connect(PORT));
            check(before == attempts && binds == 0);
        }
    }

    private static Rig online() throws IOException {
        Rig rig = new Rig();
        rig.join();
        rig.ready();
        return rig;
    }

    private static void cannotJoin(Consumer<Rig> setup) {
        Rig r = new Rig();
        setup.accept(r);
        refused(r::join);
        r.session.close();
        check(r.wifi.adds == 0 && r.wifi.enables == 0 && r.wifi.removals == 0);
    }

    private static void joinGuards() {
        for (String name : new String[] { null, "", "\"", "\n", "\\", "\ud800",
                "<unknown ssid>", String.join("", Collections.nCopies(17, "ă")) }) {
            Rig r = new Rig();
            refused(() -> r.session.join(name, KEY));
            check(r.wifi.adds == 0);
        }
        for (String key : new String[] { null, "", KEY.substring(1), KEY + "F", KEY.replace('a', 'G') }) {
            Rig r = new Rig();
            refused(() -> r.session.join(NAME, key));
            check(r.wifi.adds == 0);
        }
        Build.VERSION.SDK_INT = 33;
        cannotJoin(r -> {});
        Build.VERSION.SDK_INT = 25;
        cannotJoin(r -> r.wifi.on = false);
        cannotJoin(r -> r.wifi.info = null);
        cannotJoin(r -> r.wifi.info.id = 7);
        cannotJoin(r -> r.wifi.info.state = SupplicantState.ASSOCIATING);
        cannotJoin(r -> r.wifi.info.state = SupplicantState.COMPLETED);
        cannotJoin(r -> r.links.wifi.connecting = true);
        cannotJoin(r -> r.links.wifi.connected = true);
        cannotJoin(r -> r.wifi.readable = false);
        cannotJoin(r -> r.previous("\"" + NAME + "\""));
        cannotJoin(r -> r.previous(NAME));
        cannotJoin(r -> r.previous("50726F62C4832D6C6F63616CC483"));
        cannotJoin(r -> r.session.close());

        Rig reused = new Rig();
        reused.wifi.nextId = reused.previous("altele").networkId;
        refused(reused::join);
        check(reused.wifi.removals == 0 && reused.wifi.enables == 0);
        Rig rejected = new Rig();
        rejected.wifi.nextId = -1;
        refused(rejected::join);
        check(rejected.wifi.enables == 0 && rejected.wifi.removals == 0);
        Rig switched = new Rig();
        switched.wifi.afterAdd = () -> switched.links.wifi.connected = true;
        refused(switched::join);
        check(switched.wifi.enables == 0 && switched.wifi.removals == 1);
        Rig failed = new Rig();
        failed.wifi.enable = false;
        refused(failed::join);
        check(failed.wifi.removals == 1);
        Rig denied = new Rig();
        denied.wifi.onEnable = () -> { throw new SecurityException(NAME + KEY); };
        refused(denied::join);
        check(denied.wifi.removals == 1);
    }

    private static void wrongLink(Consumer<Rig> setup) throws IOException {
        Rig r = online();
        setup.accept(r);
        r.noTcp();
        r.session.close();
    }

    private static void routeGuards() throws IOException {
        wrongLink(r -> r.wifi.info.id++);
        wrongLink(r -> r.wifi.info.ssid = "altul");
        wrongLink(r -> r.wifi.info.state = SupplicantState.ASSOCIATING);
        wrongLink(r -> r.wifi.on = false);
        wrongLink(r -> r.wifi.dhcp = null);
        wrongLink(r -> r.wifi.dhcp.ipAddress++);
        wrongLink(r -> r.wifi.dhcp.gateway = 0);
        wrongLink(r -> r.wifi.dhcp.gateway = r.wifi.dhcp.ipAddress);
        wrongLink(r -> r.wifi.dhcp.gateway = 0x820713ac);
        wrongLink(r -> r.wifi.readable = false);
        wrongLink(r -> r.links.networks.clear());
        wrongLink(r -> r.network.info.connected = false);
        wrongLink(r -> r.network.properties = null);
        wrongLink(r -> r.links.onProperties = () -> r.wifi.info.id++);
        wrongLink(r -> r.network.caps.transports.clear());
        wrongLink(r -> r.network.caps.transports.add(4));
        wrongLink(r -> r.network.properties.routes.clear());
        wrongLink(r -> r.route.primary = false);
        wrongLink(r -> r.local.address = r.gateway);
        wrongLink(r -> r.local.prefix = 25);
        wrongLink(r -> r.links.networks.add(r.network));
        for (byte[] bytes : new byte[][] {
                { -84, 19, 7, 0 }, { -84, 19, 7, -1 }, { -84, 19, 9, 1 },
                { 127, 0, 0, 1 }, { 1, 2, 3, 4 } }) {
            Rig r = online();
            r.gateway = r.route.gateway = InetAddress.getByAddress(bytes);
            r.wifi.dhcp.gateway = (bytes[0] & 255) | ((bytes[1] & 255) << 8)
                    | ((bytes[2] & 255) << 16) | (bytes[3] << 24);
            r.noTcp();
            r.session.close();
        }
        Rig r = online();
        for (int port : new int[] { -1, 0, PORT - 1, PORT + 1, 65536 }) {
            refused(() -> r.session.connect(port));
        }
        check(r.binds == 0);
        r.network.fail = true;
        int before = attempts;
        refused(() -> r.session.connect(PORT));
        check(tcp.closed && attempts == before);
        r.network.fail = false;
        r.duringConnect = () -> { throw new IOException(NAME + KEY); };
        refused(() -> r.session.connect(PORT));
        check(tcp.closed);
        r.duringConnect = () -> r.wifi.info.id++;
        refused(() -> r.session.connect(PORT));
        check(tcp.closed);
        r.session.close();
    }

    private static void lifecycle() throws IOException {
        Rig r = new Rig();
        WifiConfiguration unrelated = r.previous("altele");
        r.noTcp();
        r.join();
        refused(r::join);
        r.noTcp();
        check(r.wifi.enables == 1);
        SystemClock.now += 16000;
        r.wifi.info = new WifiInfo();
        r.wifi.info.id = unrelated.networkId;
        r.noTcp();
        check(r.wifi.enables == 1);
        r.wifi.info = new WifiInfo();
        r.noTcp();
        r.noTcp();
        check(r.wifi.enables == 2 && r.wifi.adds == 1);
        r.ready();
        Network cellular = new Network();
        cellular.caps.transports.add(0);
        cellular.info.connected = true;
        cellular.properties = r.network.properties;
        cellular.onBind = s -> { throw new AssertionError(); };
        r.links.networks.add(0, cellular);
        Socket first = r.session.connect(PORT);
        check(first.isConnected() && !first.isClosed());
        first.close();
        Socket second = r.session.connect(PORT);
        check(r.binds == 2 && !second.isClosed());
        r.session.close();
        r.session.close();
        refused(() -> r.session.connect(PORT));
        check(second.isClosed() && r.wifi.removals == 1);
        check(r.wifi.profiles.equals(Collections.singletonList(unrelated)));
        Rig replaced = online();
        replaced.wifi.profiles.get(0).SSID = "altul";
        replaced.noTcp();
        replaced.session.close();
        check(replaced.wifi.removals == 0);
        Rig changed = online();
        changed.wifi.profiles.get(0).allowedKeyManagement.clear();
        changed.session.close();
        check(changed.wifi.removals == 0);
        Rig retry = online();
        retry.wifi.readable = false;
        retry.session.close();
        check(retry.wifi.removals == 0);
        retry.wifi.readable = true;
        retry.wifi.remove = false;
        retry.session.close();
        retry.wifi.remove = true;
        retry.session.close();
        check(retry.wifi.removals == 2 && retry.wifi.profiles.isEmpty());
    }

    private static void concurrentClose() throws Exception {
        Rig r = online();
        CountDownLatch started = new CountDownLatch(1);
        CountDownLatch resume = new CountDownLatch(1);
        r.duringConnect = () -> {
            started.countDown();
            try {
                check(resume.await(5, TimeUnit.SECONDS));
            } catch (InterruptedException error) {
                throw new AssertionError();
            }
        };
        FutureTask<Void> task = new FutureTask<>(() -> {
            refused(() -> r.session.connect(PORT));
            return null;
        });
        new Thread(task).start();
        try {
            check(started.await(5, TimeUnit.SECONDS));
            r.session.close();
            check(tcp.closed && r.wifi.removals == 1);
        } finally {
            resume.countDown();
        }
        task.get(5, TimeUnit.SECONDS);
    }

    private static void threeTablets() throws IOException {
        Rig[] tablets = { online(), online(), online() };
        Socket[] sockets = new Socket[tablets.length];
        for (int i = 0; i < tablets.length; i++) {
            Rig r = tablets[i];
            byte[] bytes = r.local.address.getAddress();
            bytes[3] += i;
            r.local.address = InetAddress.getByAddress(bytes);
            r.wifi.dhcp.ipAddress += i << 24;
            r.wifi.info.address = r.wifi.dhcp.ipAddress;
            sockets[i] = r.session.connect(PORT);
        }
        tablets[1].session.close();
        for (int i = 0; i < tablets.length; i++) {
            check(sockets[i].isClosed() == (i == 1));
            check(tablets[i].wifi.profiles.isEmpty() == (i == 1));
            tablets[i].session.close();
        }
    }

    public static void main(String[] args) throws Exception {
        Socket.setSocketImplFactory(() -> tcp = new FakeTcp());
        joinGuards();
        routeGuards();
        lifecycle();
        threeTablets();
        concurrentClose();
        System.out.println("Simulare OK · profil, reconectare, rută, port, erori și închidere concurentă");
    }
}
