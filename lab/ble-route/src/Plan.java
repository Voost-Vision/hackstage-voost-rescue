package ro.voost.lab.route;

import java.nio.ByteBuffer;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

/** Labels are assigned by the operator. They are never radio addresses. */
final class Plan {
    static final UUID ENTRY = UUID.fromString("db714d70-4c12-4aa9-bcd1-60ce441a0de7");
    static final UUID WRITE = UUID.fromString("db714d71-4c12-4aa9-bcd1-60ce441a0de7");
    static final UUID NOTIFY = UUID.fromString("db714d72-4c12-4aa9-bcd1-60ce441a0de7");
    final String mode;
    final int node, size, marker;
    final boolean fixed, end, highPriority;

    static Plan parse(String options) {
        if (options == null || !options.matches("(fixed|auto|end):[1-3]:[1-3](:(normal|high))?")) return null;
        String[] parts = options.split(":");
        int node = Integer.parseInt(parts[1]), size = Integer.parseInt(parts[2]);
        if (node > size || (size == 1 && parts[0].equals("auto"))) return null;
        return new Plan(parts[0], node, size, parts.length == 4 && parts[3].equals("high"));
    }

    private Plan(String mode, int node, int size, boolean highPriority) {
        this.mode = mode;
        this.node = node;
        this.size = size;
        fixed = mode.equals("fixed");
        end = fixed ? node == size : mode.equals("end");
        this.highPriority = !end && highPriority;
        // Preserve the label and total across reconnects, vary the route per run.
        marker = (ThreadLocalRandom.current().nextInt() & ~255) | size << 4 | node;
    }

    UUID service(int level) {
        if (!fixed || level == 1) return ENTRY;
        if (level < 2 || level > size) throw new IllegalArgumentException();
        return UUID.fromString("f4e0b7" + size + level + "-198a-43ac-a213-7992257d2309");
    }

    byte[] root() {
        return fixed ? null : ByteBuffer.allocate(5).put((byte) 0x71).putInt(marker).array();
    }

    // Reject a repeated label (even after restart) and any other lab size.
    static boolean accepts(int self, int root, int bridge) {
        int size = (self >> 4) & 15;
        if (root == 0 || size < (bridge == 0 ? 2 : 3)) return false;
        int seen = 1 << (self & 15);
        for (int id : new int[]{root, bridge}) {
            if (id == 0) break;
            int label = id & 15;
            if (((id >> 4) & 15) != size || label == 0 || label > size || (seen & (1 << label)) != 0)
                return false;
            seen |= 1 << label;
        }
        return true;
    }

    String route(byte[] path) {
        StringBuilder labels = new StringBuilder();
        if (fixed) {
            for (int i = node; i <= size; i++) labels.append(i);
        } else {
            for (int i = path.length - 1; i > 0; i -= 4) labels.append(path[i] & 15);
        }
        return labels.toString();
    }
}
