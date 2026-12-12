package ro.voost.hub;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkProperties;
import android.net.Network;
import android.net.wifi.SoftApConfiguration;
import android.os.SystemClock;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import java.io.IOException;
import java.net.*;
import java.security.*;
import java.security.spec.ECGenParameterSpec;
import java.util.*;
import javax.net.ssl.*;
import ro.voost.diagnostic.Invitation;
import ro.voost.diagnostic.Transfer;

/** Only the newly added private Wi-Fi AP address may host the exercise service. */
final class HubServer {
    private static final String ALIAS = "Voost.LocalOnly.Diagnostic";
    private static volatile Collector live;
    private static Set<InetAddress> before;

    private static Set<InetAddress> candidates(Context context) throws IOException {
        Set<String> occupied = new HashSet<>();
        ConnectivityManager manager = context.getSystemService(ConnectivityManager.class);
        for (Network network : manager.getAllNetworks()) {
            LinkProperties props = manager.getLinkProperties(network);
            if (props != null) occupied.add(props.getInterfaceName());
        }
        Set<InetAddress> matches = new HashSet<>();
        Enumeration<NetworkInterface> all = NetworkInterface.getNetworkInterfaces();
        if (all == null) throw new IOException();
        while (all.hasMoreElements()) {
            NetworkInterface net = all.nextElement();
            String name = net.getName();
            if (name == null || !name.matches("(?:wlan|swlan|softap|ap|wifi|ap_br|br_softap)[0-9]+")
                    || occupied.contains(name) || !net.isUp() || net.isLoopback()) continue;
            for (InetAddress ip : Collections.list(net.getInetAddresses()))
                if (ip instanceof Inet4Address && ip.isSiteLocalAddress()) matches.add(ip);
        }
        return matches;
    }

    static void prepare(Context context) throws IOException {
        before = candidates(context);
    }

    private static InetAddress findGateway(Context context) throws IOException {
        if (before == null) throw new IOException();
        for (int attempt = 0; attempt < 18; attempt++) {
            Set<InetAddress> available = candidates(context);
            available.removeAll(before);
            if (available.size() == 1) return available.iterator().next();
            if (!available.isEmpty()) throw new IOException();
            SystemClock.sleep(200);
        }
        throw new IOException();
    }

    private static KeyStore store() throws GeneralSecurityException, IOException {
        KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
        keys.load(null);
        return keys;
    }

    static void start(Context context, SoftApConfiguration ap) throws IOException {
        if (live != null) throw new IOException();
        InetAddress local = findGateway(context);
        SSLServerSocket listener = null;
        byte[] psk = null;
        try {
            String name = ap.getSsid();
            if (name == null) throw new IOException();
            psk = Invitation.derive(name, ap.getPassphrase());
            KeyStore keys = store();
            keys.deleteEntry(ALIAS);
            KeyPairGenerator key = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore");
            key.initialize(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_SIGN | KeyProperties.PURPOSE_VERIFY)
                    .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                    .setDigests(KeyProperties.DIGEST_SHA256, KeyProperties.DIGEST_SHA384, KeyProperties.DIGEST_SHA512)
                    .build());
            key.generateKeyPair();
            byte[] fingerprint = Transfer.hash(keys.getCertificate(ALIAS).getEncoded());
            KeyManagerFactory managers = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
            managers.init(keys, null);
            SSLContext tls = SSLContext.getInstance("TLS");
            tls.init(managers.getKeyManagers(), null, null);
            listener = (SSLServerSocket) tls.getServerSocketFactory().createServerSocket();
            listener.bind(new InetSocketAddress(local, Transfer.PORT), 6);
            Collector collector = new Collector(listener, name, psk, fingerprint, HubService.deadline, SystemClock::elapsedRealtime);
            live = collector;
            collector.start();
            listener = null;
        } catch (GeneralSecurityException error) { throw new IOException(); }
        finally {
            if (psk != null) Arrays.fill(psk, (byte) 0);
            if (listener != null) listener.close();
        }
    }

    static boolean alive() { Collector c = live; return c != null && c.alive(); }

    static String status(int node) {
        Collector c = live;
        return c == null ? "STOPPED" : c.state(node);
    }

    static String state(int node) {
        switch (status(node)) {
            case "CONNECTED": return "Conectată";
            case "AWAITING": return "Nepregătită";
            case "STARTING": return "În așteptare";
            case "OFFLINE": return "Deconectată";
            case "FAILED": return "Invitație expirată";
            default: return "Oprită";
        }
    }

    static String enroll(String request) throws GeneralSecurityException {
        Collector c = live;
        if (c == null) throw new GeneralSecurityException();
        return c.enroll(request);
    }

    static byte[] read(int node) throws IOException {
        Collector c = live;
        if (c == null) throw new IOException();
        return c.snapshot(node);
    }

    static void stop() {
        Collector c = live;
        live = null;
        before = null;
        if (c != null) c.close();
        try { store().deleteEntry(ALIAS); } catch (GeneralSecurityException | IOException ignored) { }
    }
}
