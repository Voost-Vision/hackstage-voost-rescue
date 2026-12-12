package ro.voost.diagnostic;

import android.util.Base64;
import java.io.Closeable;
import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.MGF1ParameterSpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.OAEPParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.PSource;

/** The USB host carries a public request and an opaque reply between two local endpoints. */
public final class Invitation {
    private static final int FLAGS = Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING;
    private static final int VERSION = 1;
    public static final long VALID_MS = 75000;
    public static final int MAX_SECONDS = 90 * 60;
    private static final SecureRandom RANDOM = new SecureRandom();

    private Invitation() {}

    public static byte[] random(int size) {
        byte[] v = new byte[size];
        RANDOM.nextBytes(v);
        return v;
    }

    private static void require(boolean valid) throws GeneralSecurityException {
        if (!valid) throw new GeneralSecurityException("Invitație nevalidă.");
    }

    public static int node(String value) {
        return value != null && value.matches("[123]") ? value.charAt(0) - '0' : 0;
    }

    public static int requestNode(String text) {
        return text != null && text.length() <= 1030 && text.matches("RQ1\\.[123]\\.[A-Za-z0-9_-]{60,1024}")
                ? text.charAt(4) - '0' : 0;
    }

    private static byte[] unpack(String text, String tag, int node) throws GeneralSecurityException {
        String prefix = tag + "." + node + ".";
        require(node >= 1 && node <= 3 && text != null && text.length() <= 1032 && text.startsWith(prefix));
        String raw = text.substring(prefix.length());
        require(raw.matches("[A-Za-z0-9_-]{60,1024}"));
        byte[] bytes;
        try { bytes = Base64.decode(raw, FLAGS); }
        catch (IllegalArgumentException invalid) { throw new GeneralSecurityException(); }
        require(raw.equals(Base64.encodeToString(bytes, FLAGS)));
        return bytes;
    }

    public static byte[] derive(String name, String phrase) throws GeneralSecurityException {
        byte[] ssid = name.getBytes(StandardCharsets.UTF_8);
        require(ssid.length >= 1 && ssid.length <= 32 && phrase != null && phrase.matches("[ -~]{8,63}"));
        PBEKeySpec spec = new PBEKeySpec(phrase.toCharArray(), ssid, 4096, 256);
        try { return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA1").generateSecret(spec).getEncoded(); }
        finally { spec.clearPassword(); }
    }

    private static byte[] rsa(int mode, Key key, byte[] input) throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance("RSA/ECB/OAEPWithSHA-256AndMGF1Padding");
        cipher.init(mode, key, new OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA1, PSource.PSpecified.DEFAULT));
        return cipher.doFinal(input);
    }

    public static String seal(String request, String name, byte[] psk, byte[] pin, byte[] token,
                              int seconds) throws GeneralSecurityException {
        int node = requestNode(request);
        byte[] raw = unpack(request, "RQ1", node);
        require(raw.length > 16 && raw.length < 400);
        byte[] der = Arrays.copyOfRange(raw, 16, raw.length);
        PublicKey key = KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(der));
        require(key instanceof RSAPublicKey && ((RSAPublicKey) key).getModulus().bitLength() == 2048
                && BigInteger.valueOf(65537).equals(((RSAPublicKey)key).getPublicExponent())
                && Arrays.equals(der, key.getEncoded()));
        byte[] ssid = name.getBytes(StandardCharsets.UTF_8);
        require(ssid.length > 0 && ssid.length <= 32 && psk.length == 32 && pin.length == 32 && token.length == 32
                && seconds > 0 && seconds <= MAX_SECONDS);
        byte[] body = ByteBuffer.allocate(4 + 16 + 96 + ssid.length).put((byte) VERSION).put((byte) node)
                .putShort((short) seconds).put(raw, 0, 16).put(psk).put(pin).put(token).put(ssid).array();
        try { return "JOIN1." + node + "." + Base64.encodeToString(rsa(Cipher.ENCRYPT_MODE, key, body), FLAGS); }
        finally { Arrays.fill(body, (byte) 0); }
    }

    public static final class Request {
        public final int node;
        private final byte[] nonce = random(16);
        private final long birth;
        private KeyPair pair;

        public Request(int node, long now) throws GeneralSecurityException {
            require(node >= 1 && node <= 3);
            this.node = node;
            birth = now;
            KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
            generator.initialize(2048);
            pair = generator.generateKeyPair();
        }

        public synchronized String text() throws GeneralSecurityException {
            require(pair != null);
            byte[] key = pair.getPublic().getEncoded();
            byte[] raw = ByteBuffer.allocate(16 + key.length).put(nonce).put(key).array();
            return "RQ1." + node + "." + Base64.encodeToString(raw, FLAGS);
        }

        public synchronized Access open(String reply, long now) throws GeneralSecurityException {
            KeyPair once = pair;
            pair = null;
            require(once != null && now >= birth && now - birth < VALID_MS);
            byte[] raw = unpack(reply, "JOIN1", node);
            require(raw.length == 256);
            byte[] body = rsa(Cipher.DECRYPT_MODE, once.getPrivate(), raw);
            try {
                require(body.length > 116 && body.length <= 148);
                ByteBuffer b = ByteBuffer.wrap(body);
                require(b.get() == VERSION && b.get() == node);
                int seconds = b.getShort();
                byte[] check = new byte[16];
                b.get(check);
                require(seconds > 0 && seconds <= MAX_SECONDS && MessageDigest.isEqual(check, nonce));
                return new Access(node, seconds, b);
            } finally { Arrays.fill(body, (byte) 0); }
        }
    }

    public static final class Access implements Closeable {
        public final int node, seconds;
        public final String ssid;
        public final byte[] psk = new byte[32], pin = new byte[32], token = new byte[32];

        private Access(int node, int seconds, ByteBuffer buffer) {
            this.node = node;
            this.seconds = seconds;
            buffer.get(psk).get(pin).get(token);
            ssid = StandardCharsets.UTF_8.decode(buffer).toString();
        }

        @Override public void close() {
            Arrays.fill(psk, (byte) 0);
            Arrays.fill(token, (byte) 0);
        }
    }
}
