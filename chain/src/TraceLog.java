package ro.voost.mesh;

import android.content.Context;
import android.os.BatteryManager;
import android.os.SystemClock;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

// Only constant event codes and a digest of a randomised, encrypted frame.
// Location, peer handles, endpoint addresses and the frame itself never go to disk.
final class TraceLog {
    private static final long LIMIT = 4L * 1024 * 1024;
    private static final Object FILES = new Object();
    private static final ThreadPoolExecutor WRITER = new ThreadPoolExecutor(
        1, 1, 0, TimeUnit.MILLISECONDS, new ArrayBlockingQueue<>(512));
    private interface Pending extends Runnable {}
    static final AtomicInteger missed = new AtomicInteger();
    private final String session = UUID.randomUUID().toString().substring(0, 12);
    private final Context context;
    private final int node, size;
    private final String mode;
    private final long start = SystemClock.elapsedRealtime();
    private int sequence, battery = -1;
    private long batteryAt = -60000;
    private boolean ended;
    private final Map<String, Long> links = new HashMap<>();
    private final Map<String, Long> timers = new LinkedHashMap<String, Long>() {
        @Override protected boolean removeEldestEntry(Map.Entry<String, Long> entry) { return size() > 96; }
    };

    TraceLog(Context context, int position, int size, String mode) {
        this.context = context.getApplicationContext();
        this.node = position;
        this.size = size;
        this.mode = mode;
        record("app", "start", "ok", -1, null);
    }

    private static String reference(Frame frame) {
        if (frame == null) return "";
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(frame.packet.getBytes(StandardCharsets.US_ASCII));
            String digits = "0123456789abcdef";
            StringBuilder id = new StringBuilder(16);
            for (int i = 0; i < 8; i++) id.append(digits.charAt((digest[i] >> 4) & 15)).append(digits.charAt(digest[i] & 15));
            return id.toString();
        } catch (NoSuchAlgorithmException unsupported) { return ""; }
    }

    synchronized void record(String side, String event, String code, int port, Frame frame) {
        if (ended) return;
        long t = SystemClock.elapsedRealtime() - start, wall = System.currentTimeMillis();
        int seq = ++sequence;
        if ("stop".equals(event)) ended = true;
        String ref = reference(frame);
        int slot = frame == null ? -1 : frame.slot;
        enqueue(() -> {
            try {
                if (t - batteryAt >= 60000) {
                    BatteryManager manager = context.getSystemService(BatteryManager.class);
                    int b = manager == null ? -1 : manager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
                    battery = b >= 0 && b <= 100 ? b : -1;
                    batteryAt = t;
                }
                long duration = duration(side, event, code, ref, t);
                JSONObject row = new JSONObject().put("v", 1).put("session", session).put("node", node)
                    .put("size", size).put("mode", mode).put("seq", seq).put("wall", wall).put("t", t)
                    .put("event", event).put("side", side).put("code", code).put("ms", duration)
                    .put("ref", ref).put("port", port).put("slot", slot).put("battery", battery);
                append(context, row.toString());
            } catch (IOException | JSONException | RuntimeException error) { missed.incrementAndGet(); }
        });
    }

    private static synchronized void enqueue(Pending action) {
        try { WRITER.execute(action); }
        catch (java.util.concurrent.RejectedExecutionException busy) { missed.incrementAndGet(); }
    }

    // Only measure intervals on one device, within one service run. An IP
    // response is a different packet, so never correlate it by time alone.
    private long duration(String side, String event, String code, String ref, long t) {
        if ("stop".equals(event)) return t;
        if ("signal".equals(event) || "route".equals(event) || "release".equals(event)) return -1;
        // A failed write closes Central before the next scan. Its link cannot
        // supply a start time for a subsequent failed dial (e.g. GATT 133).
        if ("out".equals(side) && (("status".equals(event) && !"ready".equals(code))
                || "scan".equals(event))) {
            links.remove("out.up");
            timers.keySet().removeIf(key -> key.startsWith("out."));
        }
        if ("disconnect".equals(event)) {
            links.put(side + ".phase", t);
            Long from = links.remove(side + ".up");
            return from == null ? -1 : t - from;
        }
        if ("status".equals(event)) {
            Long prev = links.put(side + ".status", t);
            return prev == null ? t : t - prev;
        }
        if ("drop".equals(event)) return -1;
        if (!ref.isEmpty()) {
            String key = side + "." + ref;
            if ("send".equals(event) || "return".equals(event)) timers.put(key, t);
            if ("write".equals(event) || "notify".equals(event)) {
                Long from = timers.remove(key);
                return from == null ? -1 : t - from;
            }
            return -1;
        }
        Long prev = links.put(side + ".phase", t);
        if ("connect".equals(event)) links.put(side + ".up", t);
        if ("scan".equals(event) || prev == null) return -1;
        return t - prev;
    }

    private static File file(Context context, boolean older) {
        return new File(context.getFilesDir(), older ? "previous.jsonl" : "events.jsonl");
    }

    // LF commits one JSONL record. A power loss can leave an unfinished
    // suffix. Never join it to the next start or send it to the USB reader.
    private static long completeEnd(RandomAccessFile data) throws IOException {
        long end = data.length();
        if (end == 0) return 0;
        data.seek(end - 1);
        if (data.read() == '\n') return end;
        byte[] block = new byte[4096];
        while (end > 0) {
            int n = (int) Math.min(end, block.length);
            end -= n;
            data.seek(end);
            data.readFully(block, 0, n);
            for (int i = n - 1; i >= 0; i--) if (block[i] == '\n') return end + i + 1;
        }
        return 0;
    }

    private static void append(Context context, String row) throws IOException {
        synchronized (FILES) {
            File dest = file(context, false);
            byte[] data = (row + "\n").getBytes(StandardCharsets.UTF_8);
            try (RandomAccessFile stream = new RandomAccessFile(dest, "rw")) {
                long end = completeEnd(stream);
                if (end < stream.length()) stream.setLength(end);
                if (end < LIMIT) {
                    stream.seek(end);
                    stream.write(data);
                    return;
                }
            }
            if (!dest.renameTo(file(context, true))) throw new IOException("rotate");
            try (RandomAccessFile stream = new RandomAccessFile(dest, "rw")) {
                stream.write(data);
            }
        }
    }

    // Snapshot the file handles and exact lengths. A slow USB reader cannot
    // hold the writer lock or include a partially written line.
    static void export(Context context, OutputStream target) throws IOException {
        FileInputStream[] files = new FileInputStream[2];
        long[] lengths = new long[2];
        try {
            synchronized (FILES) {
                for (int i = 0; i < 2; i++) {
                    File file = file(context, i == 0);
                    if (file.exists()) {
                        files[i] = new FileInputStream(file);
                        try (RandomAccessFile source = new RandomAccessFile(file, "r")) {
                            lengths[i] = completeEnd(source);
                        }
                    }
                }
            }
            byte[] block = new byte[8192];
            for (int i = 0; i < 2; i++) {
                while (lengths[i] > 0) {
                    int n = files[i].read(block, 0, (int) Math.min(block.length, lengths[i]));
                    if (n <= 0) break;
                    target.write(block, 0, n);
                    lengths[i] -= n;
                }
            }
        } finally {
            for (FileInputStream stream : files) if (stream != null) stream.close();
        }
    }

    private static String tail(File f) throws IOException {
        if (!f.exists()) return "";
        try (RandomAccessFile input = new RandomAccessFile(f, "r")) {
            long end = completeEnd(input);
            byte[] bytes = new byte[(int) Math.min(end, 24000)];
            input.seek(end - bytes.length);
            input.readFully(bytes);
            String text = new String(bytes, StandardCharsets.UTF_8);
            return end == bytes.length ? text : text.substring(text.indexOf('\n') + 1);
        }
    }

    static String recent(Context context) {
        ArrayDeque<String> last = new ArrayDeque<>();
        String text;
        try {
            synchronized (FILES) {
                text = tail(file(context, true)) + tail(file(context, false));
            }
        } catch (IOException unavailable) { return "Citirea jurnalului a eșuat."; }
        if (text.isEmpty()) return "Încă nu sunt evenimente.";
        for (String line : text.split("\n")) {
            try {
                JSONObject row = new JSONObject(line);
                long ms = row.getLong("ms");
                String ref = row.getString("ref");
                last.addFirst("R" + row.getInt("node") + "   +" + row.getLong("t") + " ms   ·   "
                    + row.getString("side") + " / " + row.getString("event") + "  " + row.getString("code")
                    + (ms < 0 ? "" : "   ·   " + ms + " ms")
                    + (ref.isEmpty() ? "" : "   #" + ref.substring(0, 6)));
                if (last.size() > 40) last.removeLast();
            } catch (JSONException | RuntimeException invalid) { /* skip an interrupted line */ }
        }
        return android.text.TextUtils.join("\n\n", last);
    }
    static synchronized void clear(Context context) {
        // Confirmed deletion includes pending rows. Leave the in-flight write
        // alone and serialize deletion before the next session can enqueue.
        WRITER.getQueue().removeIf(action -> action instanceof Pending);
        enqueue(() -> {
            synchronized (FILES) {
                missed.set(0);
                for (boolean old : new boolean[] { true, false }) {
                    File f = file(context, old);
                    if (f.exists() && !f.delete()) missed.incrementAndGet();
                }
            }
        });
    }
}
