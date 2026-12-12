package ro.voost.mesh;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.BluetoothStatusCodes;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.ParcelUuid;
import android.os.SystemClock;

import java.io.Closeable;
import java.util.Collections;
import java.util.UUID;
import java.util.function.BooleanSupplier;

// A foreground terminal. Scan results, GATT callbacks, writes and timers all
// run on one worker. Never reuse a scanner callback or GATT across attempts.
final class Central extends BluetoothGattCallback implements Closeable {
    private static final UUID SERVICE = UUID.fromString("63c31e00-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID WRITE = UUID.fromString("63c31e01-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID NOTIFY = UUID.fromString("63c31e02-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private static final int TIMEOUT_MS = 12000;
    private static final RelayChoice.ScanPacer SCANS = new RelayChoice.ScanPacer();

    private final Context context;
    private final int role;
    private final Radio.Events events;
    private final RelayChoice<BluetoothDevice> choice;
    private volatile boolean closed;
    private Handler worker;
    private Search search;
    private BluetoothGatt link;
    private boolean discoveryStarted;
    private BluetoothGattCharacteristic tx;
    private BluetoothGattCharacteristic rx;
    private BluetoothGattDescriptor subscription;
    private CentralChannel channel;
    private final Runnable timeout = () -> reset("retry");
    private final Runnable retry = () -> scan(false);

    Central(Context context, int role, Radio.Events events) {
        this.context = context.getApplicationContext();
        this.role = role;
        this.events = events;
        choice = role == 0 || role == 1 ? new RelayChoice<>() : null;
    }

    synchronized void start() {
        if (worker != null || closed) return;
        if (Build.VERSION.SDK_INT < 31 || role < 0 || (role > Frame.DESK && role != Frame.COMBINED)) {
            closed = true;
            events.status(0, 0, "unsupported");
            return;
        }
        HandlerThread thread = new HandlerThread("mesh-central-" + role);
        thread.start();
        worker = new Handler(thread.getLooper());
        worker.post(retry);
    }

    synchronized void send(int port, int slot, String packet) {
        if (closed || worker == null || (port != role && role != Frame.COMBINED)) return;
        worker.post(() -> {
            if (!closed && channel != null) write(channel.offer(port, slot, packet));
        });
    }

    synchronized void confirmed(int slot, String packet) {
        if (closed || worker == null || choice == null || role != slot) return;
        worker.post(() -> {
            if (!closed && choice.confirmed(packet)) stopScan();
        });
    }

    @Override public synchronized void close() {
        if (closed) return;
        closed = true;
        if (worker != null) worker.postAtFrontOfQueue(() -> {
            release();
            worker.getLooper().quit();
        });
    }

    private void scan(boolean probe) {
        if (closed || search != null) return;
        try {
            if (context.checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) != PackageManager.PERMISSION_GRANTED
                    || context.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
                reset("permission");
                return;
            }
            BluetoothManager manager = context.getSystemService(BluetoothManager.class);
            BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
            if (adapter == null || !context.getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE)) {
                reset("unsupported");
                return;
            }
            if (!adapter.isEnabled()) {
                reset("disabled");
                return;
            }
            BluetoothLeScanner scanner = adapter.getBluetoothLeScanner();
            if (scanner == null) {
                if (!probe) reset("retry");
                return;
            }
            long delay = SCANS.reserve(SystemClock.uptimeMillis());
            if (delay > 0) {
                if (!probe) worker.postDelayed(retry, delay);
                return;
            }
            if (!probe) events.status(0, 0, "dial");
            ScanFilter filter = new ScanFilter.Builder().setServiceUuid(new ParcelUuid(SERVICE)).build();
            ScanSettings settings = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build();
            search = new Search(scanner, probe);
            scanner.startScan(Collections.singletonList(filter), settings, search);
            worker.postDelayed(search.deadline, probe ? RelayChoice.SEARCH_MS : TIMEOUT_MS);
        } catch (SecurityException denied) {
            reset("permission");
        } catch (IllegalStateException unavailable) {
            if (probe) stopScan();
            else reset("retry");
        }
    }

    private final class Search extends ScanCallback {
        final BluetoothLeScanner scanner;
        final boolean probe;
        final Runnable deadline = this::finish;
        boolean waiting;

        Search(BluetoothLeScanner scanner, boolean probe) {
            this.scanner = scanner;
            this.probe = probe;
        }

        @Override public void onScanResult(int type, ScanResult result) {
            worker.post(() -> {
                if (closed || search != this || !result.isConnectable()) return;
                BluetoothDevice device = result.getDevice();
                boolean fresh = choice == null || choice.seen(device, SystemClock.uptimeMillis());
                if (probe) {
                    if (fresh) stopScan();
                } else if (fresh) {
                    connect(device);
                } else if (!waiting) {
                    // Allow another peer to advertise before reconnecting
                    // to the same one. Keep the original deadline as a cap.
                    waiting = true;
                    worker.postDelayed(deadline, 2000);
                }
            });
        }

        private void finish() {
            if (closed || search != this) return;
            if (probe) {
                stopScan();
                return;
            }
            BluetoothDevice fallback = choice == null ? null : choice.candidate(SystemClock.uptimeMillis());
            if (fallback == null) reset("retry");
            else connect(fallback);
        }

        @Override public void onScanFailed(int code) {
            worker.post(() -> {
                if (!closed && search == this) {
                    if (code == SCAN_FAILED_SCANNING_TOO_FREQUENTLY) SCANS.throttled(SystemClock.uptimeMillis());
                    if (probe) {
                        stopScan();
                        choice.forgetCandidate();
                    } else reset(code == SCAN_FAILED_FEATURE_UNSUPPORTED ? "unsupported" : "retry");
                }
            });
        }
    }

    private void connect(BluetoothDevice device) {
        boolean switching = link != null;
        release();
        if (switching) events.status(0, 0, "dial");
        if (choice != null) choice.connecting(device);
        request(() -> {
            link = device.connectGatt(context, false, this,
                BluetoothDevice.TRANSPORT_LE, BluetoothDevice.PHY_LE_1M_MASK, worker);
            return link != null;
        });
    }

    // Every accepted operation has a deadline. An idle registered link does
    // not need traffic. Only a response from the current GATT can advance it.
    private void request(BooleanSupplier operation) {
        if (closed) return;
        worker.removeCallbacks(timeout);
        try {
            if (operation.getAsBoolean()) worker.postDelayed(timeout, TIMEOUT_MS);
            else reset("retry");
        } catch (SecurityException denied) {
            reset("permission");
        } catch (IllegalStateException | IllegalArgumentException unavailable) {
            reset("retry");
        }
    }

    @Override public void onConnectionStateChange(BluetoothGatt gatt, int status, int state) {
        if (closed || link != gatt) return;
        if (status != BluetoothGatt.GATT_SUCCESS || state != BluetoothProfile.STATE_CONNECTED) {
            reset("retry");
            return;
        }
        if (!discoveryStarted) {
            discoveryStarted = true;
            request(gatt::discoverServices);
        }
    }

    @Override public void onServiceChanged(BluetoothGatt gatt) {
        if (!closed && link == gatt) reset("retry");
    }

    @Override public void onServicesDiscovered(BluetoothGatt gatt, int status) {
        if (closed || link != gatt || !discoveryStarted || tx != null) return;
        request(() -> {
            if (status != BluetoothGatt.GATT_SUCCESS) return false;
            BluetoothGattService service = gatt.getService(SERVICE);
            if (service == null) return false;
            tx = service.getCharacteristic(WRITE);
            rx = service.getCharacteristic(NOTIFY);
            if (tx == null || (tx.getProperties() & BluetoothGattCharacteristic.PROPERTY_WRITE) == 0
                    || rx == null || (rx.getProperties() & BluetoothGattCharacteristic.PROPERTY_NOTIFY) == 0) {
                return false;
            }
            subscription = rx.getDescriptor(CCCD);
            return subscription != null && gatt.setCharacteristicNotification(rx, true) && subscribe();
        });
    }

    @SuppressWarnings("deprecation")
    private boolean subscribe() {
        byte[] value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE;
        if (Build.VERSION.SDK_INT >= 33) return accepted(link.writeDescriptor(subscription, value));
        return subscription.setValue(value) && link.writeDescriptor(subscription);
    }

    @Override public void onDescriptorWrite(BluetoothGatt gatt, BluetoothGattDescriptor descriptor, int status) {
        if (closed || link != gatt || descriptor != subscription || channel != null) return;
        if (status != BluetoothGatt.GATT_SUCCESS) {
            reset("retry");
            return;
        }
        channel = new CentralChannel(role);
        write(channel.registration());
    }

    private static boolean accepted(int status) {
        if (status == BluetoothStatusCodes.ERROR_MISSING_BLUETOOTH_CONNECT_PERMISSION) throw new SecurityException();
        return status == BluetoothStatusCodes.SUCCESS;
    }

    @SuppressWarnings("deprecation")
    private void write(byte[] value) {
        if (value == null) return;
        String packet = channel.startingPacket();
        if (choice != null && packet != null) {
            long now = SystemClock.uptimeMillis();
            if (choice.beginRequest(packet, now)) stopScan();
            else if (choice.needsSearch(now)) scan(true);
            if (channel == null) return;
            // Give previously missed peers time to yield to a new one.
            BluetoothDevice other = search == null ? choice.candidate(now) : null;
            if (other != null) {
                // A fresh ready event prompts the endpoint to resend, if still
                // active. Never replay a queued packet on our own.
                connect(other);
                return;
            }
        }
        request(() -> {
            int type = BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT;
            if (Build.VERSION.SDK_INT >= 33) return accepted(link.writeCharacteristic(tx, value, type));
            tx.setWriteType(type);
            return tx.setValue(value) && link.writeCharacteristic(tx);
        });
    }

    @Override public void onCharacteristicWrite(BluetoothGatt gatt, BluetoothGattCharacteristic target, int status) {
        if (closed || link != gatt || target != tx || channel == null) return;
        if (status != BluetoothGatt.GATT_SUCCESS) {
            reset("retry");
            return;
        }
        worker.removeCallbacks(timeout);
        boolean registering = !channel.ready();
        byte[] next = channel.written();
        if (registering) events.status(role == Frame.COMBINED ? 7 : 1 << role, 0, "ready");
        write(next);
    }

    @SuppressWarnings("deprecation")
    @Override public void onCharacteristicChanged(BluetoothGatt gatt, BluetoothGattCharacteristic source) {
        if (Build.VERSION.SDK_INT < 33) onCharacteristicChanged(gatt, source, source.getValue());
    }

    @Override public void onCharacteristicChanged(BluetoothGatt gatt, BluetoothGattCharacteristic source, byte[] value) {
        if (closed || link != gatt || source != rx || channel == null) return;
        Frame frame = channel.notification(value);
        if (frame != null) {
            if (choice != null) choice.received(frame.packet);
            events.packet(channel.receivingPort(), frame.slot, frame.packet);
        }
    }

    private void stopScan() {
        Search active = search;
        if (active == null) return;
        search = null;
        worker.removeCallbacks(active.deadline);
        try { active.scanner.stopScan(active); } catch (IllegalStateException | SecurityException ignored) {}
    }

    private void release() {
        worker.removeCallbacks(timeout);
        stopScan();
        if (choice != null) choice.disconnected(closed);
        discoveryStarted = false;
        channel = null;
        tx = rx = null;
        subscription = null;
        BluetoothGatt old = link;
        link = null;
        if (old == null) return;
        try { old.disconnect(); } catch (IllegalStateException | SecurityException ignored) {}
        try { old.close(); } catch (IllegalStateException | SecurityException ignored) {}
    }

    private void reset(String status) {
        release();
        if (closed) return;
        events.status(0, 0, status);
        if ("unsupported".equals(status) || "permission".equals(status)) close();
        else worker.postDelayed(retry, 1500);
    }
}
