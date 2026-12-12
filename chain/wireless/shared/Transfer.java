package ro.voost.diagnostic;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.cert.CertificateException;
import java.security.cert.X509Certificate;
import java.util.Arrays;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import javax.net.ssl.*;

/** One authenticated diagnostic stream. No network verbs for changing the radio or the log. */
public final class Transfer {
    public static final int PORT = 38761;
    public static final int MAX_BYTES = 2 * (4 * 1024 * 1024 + 65536);
    private static final int BLOCK = 16384;
    private static final int MAGIC = 0x564c4731; // VLG1
    private static final int WELCOME = 11, PING = 12, EXPORT = 13, FINISH = 14;
    private final DataOutputStream out;
    private final DataInputStream in;

    public interface Source { void write(OutputStream destination) throws IOException; }

    public Transfer(SSLSocket socket, boolean client) throws IOException {
        socket.setUseClientMode(client);
        socket.setEnabledProtocols(new String[]{"TLSv1.2"});
        socket.setEnabledCipherSuites(new String[]{"TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256"});
        socket.setSoTimeout(6000);
        socket.setTcpNoDelay(true);
        socket.startHandshake();
        in = new DataInputStream(new BufferedInputStream(socket.getInputStream(), BLOCK));
        out = new DataOutputStream(new BufferedOutputStream(socket.getOutputStream(), BLOCK));
    }

    private static IOException invalid() { return new IOException("Transfer indisponibil."); }

    public static String hex(byte[] data) {
        StringBuilder text = new StringBuilder(data.length * 2);
        for (byte b : data) text.append(Character.forDigit((b & 255) >>> 4, 16)).append(Character.forDigit(b & 15, 16));
        return text.toString();
    }

    public static byte[] hash(byte[] data) throws GeneralSecurityException {
        return MessageDigest.getInstance("SHA-256").digest(data);
    }

    public static SSLSocketFactory pinned(byte[] expected) throws GeneralSecurityException {
        if (expected.length != 32) throw new GeneralSecurityException();
        byte[] pin = expected.clone();
        X509TrustManager trust = new X509TrustManager() {
            public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
            public void checkClientTrusted(X509Certificate[] chain, String kind) throws CertificateException {
                throw new CertificateException();
            }
            public void checkServerTrusted(X509Certificate[] chain, String kind) throws CertificateException {
                if (chain == null || chain.length != 1) throw new CertificateException();
                try {
                    if (!MessageDigest.isEqual(pin, hash(chain[0].getEncoded()))) throw new CertificateException();
                } catch (GeneralSecurityException invalid) { throw new CertificateException(); }
            }
        };
        SSLContext ssl = SSLContext.getInstance("TLS");
        ssl.init(null, new TrustManager[]{trust}, null);
        return ssl.getSocketFactory();
    }

    private static byte[] proof(int node, byte[] token, byte[] challenge) throws GeneralSecurityException {
        if (token.length != 32 || node < 1 || node > 3) throw new GeneralSecurityException();
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(token, "HmacSHA256"));
        mac.update("Voost-Log-1".getBytes(StandardCharsets.US_ASCII));
        mac.update((byte) node);
        return mac.doFinal(challenge);
    }

    public void login(int node, byte[] token) throws IOException, GeneralSecurityException {
        out.writeInt(MAGIC);
        out.writeByte(node);
        out.flush();
        byte[] challenge = new byte[32];
        in.readFully(challenge);
        out.write(proof(node, token, challenge));
        out.flush();
        if (in.readUnsignedByte() != WELCOME) throw invalid();
    }

    public int identify() throws IOException {
        if (in.readInt() != MAGIC) throw invalid();
        int node = in.readUnsignedByte();
        if (node < 1 || node > 3) throw invalid();
        return node;
    }

    public void verify(int node, byte[] token) throws IOException, GeneralSecurityException {
        byte[] challenge = Invitation.random(32);
        out.write(challenge);
        out.flush();
        byte[] response = new byte[32];
        in.readFully(response);
        if (!MessageDigest.isEqual(response, proof(node, token, challenge))) throw invalid();
        out.writeByte(WELCOME);
        out.flush();
    }

    public void ping() throws IOException {
        out.writeByte(PING);
        out.flush();
        if (in.readUnsignedByte() != PING) throw invalid();
    }

    public void finish() throws IOException {
        out.writeByte(FINISH);
        out.flush();
    }

    public boolean command(Source source) throws IOException {
        int command = in.readUnsignedByte();
        if (command == FINISH) return false;
        if (command == PING) out.writeByte(PING);
        else if (command == EXPORT) {
            source.write(new OutputStream() {
                int count;
                @Override public void write(int b) throws IOException { write(new byte[]{(byte) b}, 0, 1); }
                @Override public void write(byte[] raw, int pos, int length) throws IOException {
                    if (length < 0 || count > MAX_BYTES - length) throw invalid();
                    count += length;
                    while (length > 0) {
                        int n = Math.min(BLOCK, length);
                        out.writeShort(n);
                        out.write(raw, pos, n);
                        length -= n;
                        pos += n;
                    }
                }
            });
            out.writeShort(0);
        } else throw invalid();
        out.flush();
        return true;
    }

    public byte[] snapshot(int node) throws IOException, GeneralSecurityException {
        out.writeByte(EXPORT);
        out.flush();
        byte[] block = new byte[BLOCK];
        ByteArrayOutputStream payload = new ByteArrayOutputStream();
        int size;
        while ((size = in.readUnsignedShort()) != 0) {
            if (size > BLOCK || payload.size() > MAX_BYTES - size) throw invalid();
            in.readFully(block, 0, size);
            payload.write(block, 0, size);
        }
        byte[] raw = payload.toByteArray();
        if (raw.length == 0) return new byte[0];
        if (raw[raw.length - 1] != '\n') throw invalid();
        byte[] header = ("VLOG1 " + node + " " + raw.length + " " + hex(hash(raw)) + "\n")
                .getBytes(StandardCharsets.US_ASCII);
        byte[] reply = Arrays.copyOf(header, header.length + raw.length);
        System.arraycopy(raw, 0, reply, header.length, raw.length);
        return reply;
    }
}
