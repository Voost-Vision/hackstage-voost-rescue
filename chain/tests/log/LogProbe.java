package ro.voost.mesh;

import android.content.Context;
import android.os.SystemClock;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

public final class LogProbe {
    private static final Context APP = new Context(new File("files"));
    private static final File CURRENT = new File(APP.getFilesDir(), "events.jsonl");
    private static final File OLDER = new File(APP.getFilesDir(), "previous.jsonl");
    private static ThreadPoolExecutor writer;

    private static void check(boolean ok, String message) {
        if (!ok) throw new AssertionError(message);
    }

    // Fence the asynchronous writer without changing TraceLog or guessing a delay.
    private static void drain() throws Exception {
        writer.submit(() -> {}).get(10, TimeUnit.SECONDS);
    }

    private static byte[] snapshot() throws IOException {
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        TraceLog.export(APP, data);
        return data.toByteArray();
    }

    private static void stop(TraceLog log) {
        log.record("app", "stop", "service", -1, null);
        log.record("out", "status", "retry", -1, null);
        log.record("app", "stop", "service", -1, null);
    }

    private static void relay(String[] args) throws Exception {
        TraceLog log = new TraceLog(APP, 1, 2, "hop");
        log.record("out", "connect", "ok", -1, null);
        for (int slot = 0; slot < 2; slot++) {
            Frame request = Frame.data(slot, args[1 + 2 * slot]);
            Frame reply = Frame.data(slot, args[2 + 2 * slot]);
            log.record("in", "receive", "ok", slot, request);
            log.record("out", "send", "offer", slot, request);
            SystemClock.advance(17);
            log.record("out", "write", "ok", -1, request);
            log.record("out", "reply", "ok", slot, reply);
            log.record("in", "return", "queued", slot, reply);
            SystemClock.advance(23);
            log.record("in", "notify", "notify_0", -1, reply);
        }
        log.record("out", "disconnect", "gatt_133", -1, null);
        stop(log);
    }

    private static void writeBatch(TraceLog log, String side) {
        for (int i = 0; i < 64; i++) log.record(side, "status", "ready", -1, null);
    }

    private static void rotate(TraceLog log, ExecutorService pool) throws Exception {
        for (int i = 0; i < 256; i++) {
            long before = CURRENT.length();
            Future<?> in = pool.submit(() -> writeBatch(log, "in"));
            Future<?> out = pool.submit(() -> writeBatch(log, "out"));
            in.get(10, TimeUnit.SECONDS);
            out.get(10, TimeUnit.SECONDS);
            drain();
            check(TraceLog.missed.get() == 0, "Evenimente pierdute în timpul rotației");
            if (CURRENT.length() < before && OLDER.exists()) return;
        }
        throw new AssertionError("Nicio rotație după 32768 de evenimente");
    }

    private static void rotation() throws Exception {
        TraceLog log = new TraceLog(APP, 1, 2, "hop");
        ExecutorService pool = Executors.newFixedThreadPool(3);
        CountDownLatch reading = new CountDownLatch(1), resume = new CountDownLatch(1);
        try {
            rotate(log, pool);
            try (OutputStream before = Files.newOutputStream(Paths.get("before.jsonl"))) {
                Files.copy(OLDER.toPath(), before);
                Files.copy(CURRENT.toPath(), before);
            }
            Future<?> slow = pool.submit(() -> {
                try (OutputStream file = Files.newOutputStream(Paths.get("slow.jsonl"))) {
                    TraceLog.export(APP, new OutputStream() {
                        @Override public void write(int b) throws IOException { file.write(b); }
                        @Override public void write(byte[] b, int off, int len) throws IOException {
                            file.write(b, off, len);
                            reading.countDown();
                            try {
                                check(resume.await(20, TimeUnit.SECONDS), "Exportul blochează scrierea");
                            } catch (InterruptedException e) { throw new IOException(e); }
                        }
                    });
                }
                return null;
            });
            check(reading.await(5, TimeUnit.SECONDS), "Exportul nu a produs primul bloc");
            rotate(log, pool);
            writeBatch(log, "in");
            writeBatch(log, "out");
            log.record("out", "error", "scan_timeout", -1, null);
            stop(log);
            drain();
            resume.countDown();
            slow.get(10, TimeUnit.SECONDS);
        } finally {
            resume.countDown();
            pool.shutdownNow();
        }
    }

    private static void consent() throws Exception {
        DialogProbe dialog = new DialogProbe(APP);
        check(CURRENT.length() > 0 && OLDER.length() > 0, "Proba cere ambele generații");
        byte[] before = snapshot();
        dialog.chooseDelete(false);
        drain();
        check(Arrays.equals(before, snapshot()), "Renunțarea a modificat jurnalul");
        dialog.chooseDelete(true);
        drain();
        check(!CURRENT.exists() && !OLDER.exists(), "Ștergerea confirmată a lăsat date pe disc");
    }

    private static void writeError() throws Exception {
        check(CURRENT.mkdir(), "Nu am putut simula destinația indisponibilă");
        TraceLog log = new TraceLog(APP, 1, 2, "hop");
        drain();
        check(TraceLog.missed.get() == 1, "Scrierea eșuată nu a fost numărată exact o dată");
        check(CURRENT.delete(), "Nu am putut restabili destinația");
        log.record("out", "error", "scan_timeout", -1, null);
        drain();
        String message = new DialogProbe(APP).open(true);
        check(message.contains("Evenimente nesalvate pe disc · 1") && message.contains("scan_timeout"),
            "Lipsește avertizarea despre pierdere sau eroarea de scanare");
        stop(log);
    }

    private static void fullQueue() throws Exception {
        CountDownLatch blocked = new CountDownLatch(1), release = new CountDownLatch(1);
        Future<?> waiting = writer.submit(() -> {
            blocked.countDown();
            check(release.await(15, TimeUnit.SECONDS), "Scriitorul nu a fost deblocat");
            return null;
        });
        try {
            check(blocked.await(5, TimeUnit.SECONDS), "Scriitorul nu a pornit");
            TraceLog log = new TraceLog(APP, 1, 2, "hop");
            int free = writer.getQueue().remainingCapacity();
            for (int i = 1; i < free; i++) log.record("out", "status", "ready", -1, null);
            stop(log);
            check(writer.getQueue().remainingCapacity() == 0, "Coada nu este plină după stop");
            new DialogProbe(APP).chooseDelete(true);
        } finally {
            release.countDown();
        }
        waiting.get(5, TimeUnit.SECONDS);
        writer.shutdown();
        check(writer.awaitTermination(10, TimeUnit.SECONDS), "Scrierea nu s-a încheiat");
        check(snapshot().length == 0, "Ștergerea s-a pierdut când coada era plină");
    }

    public static void main(String[] args) throws Exception {
        Field field = TraceLog.class.getDeclaredField("WRITER");
        field.setAccessible(true);
        writer = (ThreadPoolExecutor) field.get(null);
        Files.createDirectories(APP.getFilesDir().toPath());
        try {
            switch (args[0]) {
                case "relay": relay(args); break;
                case "retry":
                    TraceLog retry = new TraceLog(APP, 1, 3, "hop");
                    retry.record("out", "connect", "ok", -1, null);
                    SystemClock.advance(400);
                    retry.record("out", "signal", "rssi_-62", -1, null);
                    retry.record("out", "error", "write_1", -1, null);
                    retry.record("out", "status", "retry", -1, null);
                    SystemClock.advance(400);
                    retry.record("out", "disconnect", "gatt_133", -1, null);
                    retry.record("out", "connect", "ok", -1, null);
                    SystemClock.advance(70);
                    retry.record("out", "disconnect", "gatt_0", -1, null);
                    stop(retry);
                    break;
                case "rotate": rotation(); break;
                case "clear": consent(); break;
                case "error": writeError(); break;
                case "full": fullQueue(); break;
                case "read": break;
                default: throw new IllegalArgumentException(args[0]);
            }
            if (!writer.isShutdown()) drain();
            int expected = args[0].equals("error") ? 1 : 0;
            check(TraceLog.missed.get() == expected, "Nesalvate pe disc: " + TraceLog.missed.get());
            Files.write(Paths.get("export.jsonl"), snapshot());
            Files.write(Paths.get("recent.txt"), TraceLog.recent(APP).getBytes(StandardCharsets.UTF_8));
        } finally {
            writer.shutdownNow();
        }
    }
}
