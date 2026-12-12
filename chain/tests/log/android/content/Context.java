package android.content;

import android.os.BatteryManager;
import java.io.File;

public class Context {
    private final File files;

    public Context(File files) { this.files = files; }
    public Context getApplicationContext() { return this; }
    public File getFilesDir() { return files; }
    public <T> T getSystemService(Class<T> service) { return service.cast(new BatteryManager()); }
}
