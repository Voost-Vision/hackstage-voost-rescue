package ro.voost.mesh;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.Binder;
import android.os.ParcelFileDescriptor;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.OutputStream;

// One read-only snapshot for an already authorised ADB shell on the test tablet.
// No directory traversal, browsing, remote control or general application access.
public final class LogProvider extends ContentProvider {
    @Override public boolean onCreate() { return true; }
    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (Binder.getCallingUid() != android.os.Process.SHELL_UID
                || !"r".equals(mode) || !"content://ro.voost.chain.logs/events".equals(uri.toString())) {
            throw new SecurityException("Doar exportul local ADB este disponibil");
        }
        Context context = getContext();
        return openPipeHelper(uri, "application/x-ndjson", null, context,
            (fd, target, type, options, app) -> {
                try (OutputStream out = new ParcelFileDescriptor.AutoCloseOutputStream(fd)) {
                    TraceLog.export(app, out);
                } catch (IOException ignored) { /* Reader disconnected. */ }
            });
    }
    @Override public String getType(Uri uri) { return "application/x-ndjson"; }
    @Override public Cursor query(Uri uri, String[] p, String s, String[] a, String o) { throw new UnsupportedOperationException(); }
    @Override public Uri insert(Uri uri, ContentValues v) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String s, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
