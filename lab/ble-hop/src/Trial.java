package ro.voost.blehop;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

// One independent pair of exercise terminals and a desk. No transport shortcuts.
final class Trial {
    interface Wire {
        void send(int from, int slot, byte[] packet);
    }

    private static final SecureRandom RANDOM = new SecureRandom();
    private static byte[] random(int length) {
        byte[] data = new byte[length];
        RANDOM.nextBytes(data);
        return data;
    }

    private static final class Slot {
        final SecretKeySpec key = new SecretKeySpec(random(32), "AES");
        final byte[] id = random(16);
        long desk = -1, receipt = -1, taken = -1;

        Cipher cipher(int mode, int slot, boolean reply, byte[] iv) throws GeneralSecurityException {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(mode, key, new GCMParameterSpec(128, iv));
            String aad = (reply ? "v1/reply/" : "v1/alert/") + slot;
            c.updateAAD(aad.getBytes(StandardCharsets.US_ASCII));
            return c;
        }

        byte[] seal(int slot, boolean reply, boolean taken) {
            byte[] body = Arrays.copyOf(id, 18);
            body[16] = 1; // fictional landmark 1, or receipt
            body[17] = (byte) (reply ? (taken ? 1 : 0) : 2);
            byte[] iv = random(12);
            byte[] packet = Arrays.copyOf(iv, 46);
            try {
                cipher(Cipher.ENCRYPT_MODE, slot, reply, iv).doFinal(body, 0, body.length, packet, 12);
            } catch (GeneralSecurityException error) {
                throw new IllegalStateException("Criptare indisponibilă");
            }
            return packet;
        }

        int open(int slot, boolean reply, byte[] packet) {
            if (packet == null || packet.length != 46) return -1;
            try {
                byte[] body = cipher(Cipher.DECRYPT_MODE, slot, reply, Arrays.copyOf(packet, 12))
                        .doFinal(packet, 12, 34);
                if (body.length == 18 && Arrays.equals(id, Arrays.copyOf(body, 16)) && body[16] == 1)
                    return body[17];
            } catch (GeneralSecurityException invalid) {
                // Missing authentication is never a receipt.
            }
            return -1;
        }
    }

    private final Slot[] slots = {new Slot(), new Slot()};
    private final Wire wire;
    long sent = -1, action = -1, end = -1;
    int selected = -1, rejected;
    final long limit;

    Trial(Wire wire, long limit) {
        this.wire = wire;
        this.limit = limit;
    }

    boolean active(long ms) { return end < 0 && ms < limit; }
    boolean both() { return slots[0].receipt >= 0 && slots[1].receipt >= 0; }
    int cases() { return (slots[0].desk >= 0 ? 1 : 0) + (slots[1].desk >= 0 ? 1 : 0); }
    boolean complete() { return selected >= 0 && slots[selected].taken >= 0; }

    void start(long ms) {
        if (!active(ms) || sent >= 0) return;
        sent = ms;
        for (int i = 0; i < 2; i++) wire.send(i, i, slots[i].seal(i, false, false));
    }

    void take(int i, long ms) {
        if (!active(ms) || !both() || selected >= 0 || i < 0 || i > 1) return;
        action = ms;
        selected = i;
        wire.send(Frame.DESK, i, slots[i].seal(i, true, true));
    }

    // Only a fully assembled notification can reach either recipient.
    void receive(int port, int i, byte[] packet, long ms) {
        if (!active(ms) || sent < 0 || i < 0 || i > 1) return;
        Slot s = slots[i];
        if (port == Frame.DESK && s.open(i, false, packet) == 2) {
            if (s.desk < 0) s.desk = ms;
            wire.send(Frame.DESK, i, s.seal(i, true, selected == i));
            return;
        }
        int state = port == i ? s.open(i, true, packet) : -1;
        if (s.desk >= 0 && state == 0) {
            if (s.receipt < 0) s.receipt = ms;
        } else if (state == 1 && selected == i && s.receipt >= 0) {
            s.taken = ms;
            end = ms;
        } else rejected++;
    }

    String state(int i) {
        Slot s = slots[i];
        return s.taken >= 0 ? "Alertă preluată" : s.receipt >= 0 ? "Alertă primită"
                : sent < 0 ? "SOS în așteptare" : "Fără confirmare";
    }

    String times() {
        String receipts = "\nPrimiri de la start (ms) · A " + (slots[0].receipt < 0 ? "—" : slots[0].receipt)
                + " · B " + (slots[1].receipt < 0 ? "—" : slots[1].receipt);
        if (complete()) return receipts + "\nPreluare " + (selected == 0 ? "A" : "B")
                + " la " + end + " ms · retur " + (end - action) + " ms";
        return receipts + (end < 0 ? "" : "\nObservare · " + end + " ms");
    }

    String summary() {
        long last = Math.max(slots[0].receipt, slots[1].receipt);
        return " cases=" + cases() + " selected=" + (selected < 0 ? "-" : selected == 0 ? "A" : "B")
                + " sent_ms=" + sent
                + " deskA_ms=" + slots[0].desk + " deskB_ms=" + slots[1].desk
                + " receiptA_ms=" + slots[0].receipt + " receiptB_ms=" + slots[1].receipt
                + " action_ms=" + action + " reaction_ms=" + (action < 0 ? -1 : action - last)
                + " takenA_ms=" + slots[0].taken + " takenB_ms=" + slots[1].taken
                + " return_ms=" + (complete() ? end - action : -1)
                + " rejected=" + rejected + " observed_ms=" + end;
    }
}
