package ro.voost.hub;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.Binder;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import java.io.*;
import java.security.GeneralSecurityException;
import java.util.concurrent.atomic.AtomicBoolean;
import ro.voost.diagnostic.Invitation;

/** DUMP manifest permission plus an explicit shell check, including ContentProvider.call. */
public final class LogProvider extends ContentProvider {
    private static final String BASE = "content://ro.voost.hub.logs/events/";
    private final AtomicBoolean[] busy = { null, new AtomicBoolean(), new AtomicBoolean(), new AtomicBoolean() };
    @Override public boolean onCreate() { return true; }

    private static void shell() {
        if (Binder.getCallingUid() != android.os.Process.SHELL_UID) throw new SecurityException();
    }

    @Override public Bundle call(String method, String arg, Bundle extra) {
        shell();
        Bundle reply = new Bundle();
        String value = "FAILED";
        long identity = Binder.clearCallingIdentity();
        try {
            int n = Invitation.node(arg);
            if ("state".equals(method) && n > 0) value = HubServer.status(n);
            if ("enroll".equals(method) && Invitation.requestNode(arg) > 0) value = HubServer.enroll(arg);
        } catch (GeneralSecurityException | RuntimeException ignored) {
            // Fixed response only, no log of the envelope.
        } finally { Binder.restoreCallingIdentity(identity); }
        reply.putString("voost", value);
        return reply;
    }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        shell();
        int node = Invitation.node(uri.getLastPathSegment());
        if (!"r".equals(mode) || node == 0 || !(BASE + node).equals(uri.toString())) throw new SecurityException();
        if (!busy[node].compareAndSet(false, true)) throw new FileNotFoundException();
        try {
            return openPipeHelper(uri, "application/octet-stream", null, node, (fd, target, type, options, n) -> {
                try (OutputStream out = new ParcelFileDescriptor.AutoCloseOutputStream(fd)) {
                    out.write(HubServer.read(n));
                } catch (IOException | RuntimeException ignored) { /* No partial header on device failure. */ }
                finally { busy[n].set(false); }
            });
        } catch (FileNotFoundException | RuntimeException e) {
            busy[node].set(false);
            throw e;
        }
    }

    @Override public String getType(Uri uri) { return "application/octet-stream"; }
    @Override public Cursor query(Uri uri, String[] p, String s, String[] a, String o) { throw new UnsupportedOperationException(); }
    @Override public Uri insert(Uri uri, ContentValues v) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String s, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
