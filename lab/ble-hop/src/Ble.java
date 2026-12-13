package ro.voost.blehop;

import android.bluetooth.BluetoothAdapter;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import java.util.UUID;

abstract class Ble {
    static final UUID SERVICE = UUID.fromString("db714d70-4c12-4aa9-bcd1-60ce441a0de7");
    static final UUID WRITE = UUID.fromString("db714d71-4c12-4aa9-bcd1-60ce441a0de7");
    static final UUID NOTIFY = UUID.fromString("db714d72-4c12-4aa9-bcd1-60ce441a0de7");
    static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    final Context context;
    final BluetoothAdapter adapter;
    final Handler handler;
    final Main events;
    final boolean codedDiscovery;
    boolean closed;

    Ble(Main main, BluetoothAdapter adapter, boolean codedDiscovery) {
        this.events = main;
        this.codedDiscovery = codedDiscovery;
        this.context = main.getApplicationContext();
        this.adapter = adapter;
        handler = new Handler(main.getMainLooper());
    }

    abstract void close();

    void run(Runnable task) {
        if (closed) return;
        try { task.run(); }
        catch (SecurityException denied) { events.fail("permisiune"); }
        catch (RuntimeException error) { events.fail("eroare_ble"); }
    }

    void post(Runnable task) { handler.post(() -> run(task)); }

    boolean canDiscoverCoded() {
        return Build.VERSION.SDK_INT >= 26 && adapter.isLeCodedPhySupported()
                && adapter.isLeExtendedAdvertisingSupported();
    }

    static int capabilities(BluetoothAdapter adapter) {
        if (Build.VERSION.SDK_INT < 26) return 1;
        return 1 | (adapter.isLe2MPhySupported() ? 2 : 0) | (adapter.isLeCodedPhySupported() ? 4 : 0);
    }

    static String describe(BluetoothAdapter adapter) {
        String base = "api=" + Build.VERSION.SDK_INT + " advertising=" + adapter.isMultipleAdvertisementSupported()
                + " filter=" + adapter.isOffloadedFilteringSupported() + " batch=" + adapter.isOffloadedScanBatchingSupported();
        if (Build.VERSION.SDK_INT < 26) return base + " phy2M=NA coded=NA extended=NA periodic=NA";
        return base + " phy2M=" + adapter.isLe2MPhySupported() + " coded=" + adapter.isLeCodedPhySupported()
                + " extended=" + adapter.isLeExtendedAdvertisingSupported()
                + " periodic=" + adapter.isLePeriodicAdvertisingSupported();
    }

    static String phy(int phy) {
        return phy == 1 ? "1M" : phy == 2 ? "2M" : phy == 3 ? "Coded" : "NA";
    }

    void measured(String source, int tx, int rx, int status) {
        if (status == 0) events.note("phy=" + source + " tx=" + phy(tx) + " rx=" + phy(rx));
        else events.note("phy=" + source + " status=" + status);
    }
}
