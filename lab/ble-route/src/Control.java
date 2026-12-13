package ro.voost.lab.route;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.Binder;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.os.Process;
import java.io.IOException;
import java.io.OutputStream;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;

/** Only an authorized local shell. No intent extras, settings or arbitrary paths. */
public final class Control extends ContentProvider {
    static MainActivity foreground; // main thread only
    static MainActivity waiting; // Only during the system permission dialog.
    private static final String LOG = "content://ro.voost.lab.route.logs/events";

    @Override public boolean onCreate() { return true; }

    private void requireShell() {
        if (Binder.getCallingUid() != Process.SHELL_UID) throw new SecurityException();
    }

    @Override public Bundle call(String method, String arg, Bundle extras) {
        requireShell();
        boolean lockedStart = "start".equals(method) && !RelayService.unlocked(getContext());
        FutureTask<String> command = new FutureTask<>(() -> {
            if ("stop".equals(method)) return stop();
            if ("status".equals(method)) return waiting != null ? "PERMISSION" : RelayService.status();
            return lockedStart || foreground == null ? "NO_UI" : foreground.command(method, arg);
        });
        new Handler(Looper.getMainLooper()).post(command);
        Bundle reply = new Bundle();
        try {
            reply.putString("route", command.get(3, TimeUnit.SECONDS));
        } catch (Exception failed) {
            command.cancel(false);
            reply.putString("route", "UNKNOWN");
        }
        return reply;
    }

    static String stop() {
        if (waiting != null) waiting.cancelPermission();
        return RelayService.stop();
    }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws java.io.FileNotFoundException {
        requireShell();
        if (!"r".equals(mode) || !LOG.equals(uri.toString())) throw new SecurityException();
        return openPipeHelper(uri, getType(uri), null, getContext(), (fd, target, type, options, context) -> {
            try (OutputStream out = new ParcelFileDescriptor.AutoCloseOutputStream(fd)) {
                TraceLog.export(context, out);
            } catch (IOException disconnected) { /* Reader left. */ }
        });
    }

    @Override public String getType(Uri uri) { return "application/x-ndjson"; }
    @Override public Cursor query(Uri uri, String[] p, String s, String[] a, String o) { throw new UnsupportedOperationException(); }
    @Override public Uri insert(Uri uri, ContentValues v) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String s, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
