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
import android.bluetooth.le.ScanRecord;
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
import java.lang.reflect.Method;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.function.IntSupplier;

// A foreground terminal. Scan results, GATT callbacks, writes and timers all
// run on one worker. Never reuse a scanner callback or GATT across attempts.
final class Central extends BluetoothGattCallback implements Closeable {
    private static final UUID SERVICE = UUID.fromString("63c31e00-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID WRITE = UUID.fromString("63c31e01-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID NOTIFY = UUID.fromString("63c31e02-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private static final int TIMEOUT_MS = 12000;
    // BluetoothStatusCodes.ERROR_GATT_WRITE_REQUEST_BUSY (API 33).
    // Keep Central compilable with hosts exposing only the older status subset.
    private static final int WRITE_REQUEST_BUSY = 201;
    private static final int[] WRITE_BACKOFF_MS = {50, 100, 200};
    private static final int PEER_CHECK_MS = 2000;
    private static final int MISSING_CHECKS = 3;
    private static final int RETURN_GRACE_MS = 12000;
    private static final int RETRY_GAP_MS = 6000;
    private static final int SHORTCUT_INTERVAL_MS = 15000;
    private static final int RSSI_IDLE_MS = 100;
    private static final int RSSI_INTERVAL_MS = 1000;
    private static final RelayChoice.ScanPacer SCANS = new RelayChoice.ScanPacer();

    private final Context context;
    private final int role;
    private final UUID serviceId;
    private final boolean tablet;
    private final Radio.Events events;
    private final RelayChoice<BluetoothDevice> choice;
    private final AutoRoute route;
    private volatile boolean closed;
    private Handler worker;
    private Search search;
    private BluetoothGatt link;
    private PeerWatch watch;
    private boolean discoveryStarted;
    private BluetoothGattCharacteristic tx;
    private BluetoothGattCharacteristic rx;
    private BluetoothGattDescriptor subscription;
    private CentralChannel channel;
    private final Runnable timeout = this::expired;
    private Runnable deferredWrite;
    private final Runnable retry = () -> scan(false);
    private final Runnable sample = this::readSignal;
    private boolean readingSignal;
    private long nextSample;
    private int requiredDepth;
    private byte[] afterSubscribe;
    private String phoneRequest;
    private final Retry[] recent = new Retry[Frame.DESK], previous = new Retry[Frame.DESK];
    private boolean renewed;
    private long nextShortcut;
    private long scanStarted;
    private boolean registeredOnce;
    private int failedDiscoveries;

    // Depth zero selects the participant's automatic BLE route. Positive
    // depths are reserved for supervised measurements. Set before start().
    synchronized void requireDeskPath(int depth) {
        if (worker != null || closed) throw new IllegalStateException();
        if (depth < 0 || depth > 3) throw new IllegalArgumentException();
        requiredDepth = depth;
        if (choice != null) choice.automatic(depth == 0);
    }

    static int deskPathDepth(ScanResult result, UUID service) {
        return Math.max(0, advertisedDepth(result, service));
    }

    private static int advertisedDepth(ScanResult result, UUID service) {
        ScanRecord record = result.getScanRecord();
        List<ParcelUuid> ids = record == null ? null : record.getServiceUuids();
        if (ids == null) return 0;
        boolean present = false;
        UUID path = null;
        for (ParcelUuid parcel : ids) {
            UUID id = parcel == null ? null : parcel.getUuid();
            if (service.equals(id)) present = true;
            if (id == null || id.getMostSignificantBits() >>> 40 != 0x56524dL) continue;
            if (path != null) return -1;
            path = id;
        }
        if (path == null) return 0;
        if (!present || path.getMostSignificantBits() >>> 32 != 0x56524d72L) return -1;
        int root = (int) path.getMostSignificantBits();
        int second = (int) (path.getLeastSignificantBits() >>> 32);
        int third = (int) path.getLeastSignificantBits();
        if (root == 0 || second == root || third == root) return -1;
        if (second == 0) return third == 0 ? 1 : -1;
        if (third == second) return -1;
        return third == 0 ? 2 : 3;
    }

    Central(Context context, int role, Radio.Events events) {
        this(context, role, events, SERVICE, false, null);
    }

    // Only the separate test APK uses the legacy scanner with location permission.
    Central(Context context, UUID next, Radio.Events events) {
        this(context, Frame.COMBINED, events, next, true, null);
    }

    Central(Context context, UUID serviceId, Radio.Events events, int self, boolean echo, Consumer<byte[]> onPath) {
        this(context, Frame.COMBINED, events, serviceId, true, new AutoRoute(serviceId, self, echo, onPath));
    }

    private Central(Context context, int role, Radio.Events events, UUID serviceId, boolean tablet, AutoRoute route) {
        this.context = context.getApplicationContext();
        this.role = role;
        this.serviceId = serviceId;
        this.tablet = tablet;
        this.events = events;
        this.route = route;
        choice = role == 0 || role == 1 ? new RelayChoice<>() : null;
    }

    // Worker-confined. Advertisements only suggest a route. The parent must
    // still accept its exact advertised path in the registration write.
    private static final class AutoRoute {
        static final int COLLECT_MS = 600;
        private static final int MAX_PEERS = 8;
        private static final int FRESH_MS = 15000;
        private static final int EXTRA_HOP_DB = 12;

        private static final class Parent {
            final BluetoothDevice device;
            final byte[] path;
            final int missed, score;
            final long seen;

            Parent(BluetoothDevice device, byte[] path, int rssi, int missed) {
                this.device = device;
                this.path = path;
                this.missed = missed;
                int signal = rssi >= -127 && rssi < 0 ? rssi : -128;
                score = signal - (path.length == 9 ? EXTRA_HOP_DB : 0);
                seen = SystemClock.elapsedRealtime();
            }
        }

        // A new peer precedes a failed one. At equal scores prefer the
        // shorter path, then use the path itself to break ties consistently.
        private static final Comparator<Parent> ORDER = Comparator
                .comparingInt((Parent p) -> p.missed)
                .thenComparingInt(p -> -p.score)
                .thenComparingInt(p -> p.path.length)
                .thenComparing(p -> ByteBuffer.wrap(p.path));
        private final ArrayList<Parent> candidates = new ArrayList<>();
        private final ArrayList<BluetoothDevice> missed = new ArrayList<>();
        private final UUID service;
        private final int self;
        private final byte mode;
        private final Consumer<byte[]> onPath;
        private Parent current;

        AutoRoute(UUID serviceId, int self, boolean echo, Consumer<byte[]> onPath) {
            if (self == 0) throw new IllegalArgumentException("Invalid relay identifier");
            this.service = Objects.requireNonNull(serviceId);
            this.self = self;
            this.mode = (byte) (echo ? 0x71 : 0x72);
            this.onPath = Objects.requireNonNull(onPath);
        }

        boolean offer(ScanResult result, boolean shortcut) {
            BluetoothDevice device = result.getDevice();
            ScanRecord record = result.getScanRecord();
            if (device == null || record == null) return false;
            List<ParcelUuid> services = record.getServiceUuids();
            if (services == null) return false;
            // Replace the previous observation even if this peer has since
            // changed mode or become a descendant of this tablet.
            candidates.removeIf(p -> device.equals(p.device));
            boolean matchingService = false;
            UUID route = null;
            for (ParcelUuid parcel : services) {
                if (parcel == null) continue;
                UUID id = parcel.getUuid();
                if (service.equals(id)) matchingService = true;
                else if (id != null && id.getMostSignificantBits() >>> 40 == 0x56524dL) {
                    if (route != null) return false;
                    route = id;
                }
            }
            if (!matchingService || route == null) return false;
            // Android has already decoded the BLE wire order. In Java UUID
            // order the envelope is VRM, mode, then three big-endian slots.
            ByteBuffer ids = ByteBuffer.allocate(16)
                    .putLong(route.getMostSignificantBits()).putLong(route.getLeastSignificantBits());
            int root = ids.getInt(4);
            int relay = ids.getInt(8);
            if (ids.get(3) != mode || root == 0 || root == self || relay == root || relay == self
                    || ids.getInt(12) != 0) return false; // no room to append self
            // A silent route may bypass one hop to its own root. Never
            // oscillate between two relays while that desk is unavailable.
            if (shortcut && (relay != 0 || device.equals(current.device)
                    || root != ByteBuffer.wrap(current.path).getInt(1))) return false;
            byte[] path = Arrays.copyOfRange(ids.array(), 3, relay == 0 ? 8 : 12);
            candidates.add(new Parent(device, path, result.getRssi(), missed.indexOf(device)));
            candidates.sort(ORDER);
            if (candidates.size() > MAX_PEERS) candidates.remove(MAX_PEERS);
            return true;
        }

        BluetoothDevice next() {
            long now = SystemClock.elapsedRealtime();
            while (!candidates.isEmpty()) {
                Parent candidate = candidates.remove(0);
                if (now - candidate.seen >= FRESH_MS) continue;
                current = candidate;
                return current.device;
            }
            return null;
        }

        BluetoothDevice lost() {
            if (current == null) {
                candidates.clear(); // failed scan
                return null;
            }
            missed.remove(current.device);
            if (missed.size() == MAX_PEERS) missed.remove(0);
            missed.add(current.device);
            current = null;
            return next();
        }

        byte[] registration(byte[] header) {
            byte[] path = current.path;
            return ByteBuffer.allocate(header.length + path.length).put(header).put(path).array();
        }

        void accepted() {
            missed.clear();
            byte[] path = current.path;
            onPath.accept(ByteBuffer.allocate(path.length + 4).put(path).putInt(self).array());
        }

        void clear() {
            current = null;
            candidates.clear();
            missed.clear();
        }
    }

    synchronized void start() {
        if (worker != null || closed) return;
        if (Build.VERSION.SDK_INT < (tablet ? 24 : 31) || role < 0 || (role > Frame.DESK && role != Frame.COMBINED)) {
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
            if (closed) return;
            if (tablet && (channel == null || !channel.ready() || channel.full())) {
                try {
                    events.trace("drop", channel == null || !channel.ready() ? "offline" : "queue_full",
                        Frame.data(slot, packet));
                } catch (java.io.IOException ignored) {}
                return;
            }
            if (channel != null) write(channel.offer(port, slot, packet));
        });
    }

    synchronized void releaseSlot(int slot) {
        if (closed || worker == null || route == null || slot < 0 || slot >= Frame.DESK) return;
        worker.post(() -> {
            if (closed || channel == null || !channel.ready()) return;
            recent[slot] = previous[slot] = null;
            write(channel.releaseSlot(slot));
        });
    }

    private void expired() {
        events.trace("error", "gatt_timeout", channel == null ? null : channel.current());
        reset("retry");
    }

    synchronized void confirmed(int slot, String packet) {
        if (closed || worker == null || choice == null || role != slot) return;
        worker.post(() -> {
            if (!closed && choice.confirmed(packet, SystemClock.uptimeMillis())) {
                stopScan();
                clearSilence();
            }
        });
    }

    @Override public synchronized void close() {
        if (closed) return;
        closed = true;
        if (worker != null) worker.postAtFrontOfQueue(() -> {
            release();
            if (route != null) route.clear();
            worker.getLooper().quit();
        });
    }

    private void scan(boolean probe) {
        if (closed || search != null) return;
        try {
            boolean allowed = Build.VERSION.SDK_INT < 31
                    ? tablet && context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                    : context.checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED
                        && context.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
            if (!allowed) {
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
            long now = SystemClock.uptimeMillis();
            long delay = SCANS.reserve(now);
            if (delay > 0) {
                if (!probe) worker.postDelayed(retry, delay);
                return;
            }
            scanStarted = now;
            if (!probe) events.status(0, 0, "dial");
            ScanFilter filter = new ScanFilter.Builder().setServiceUuid(new ParcelUuid(serviceId)).build();
            ScanSettings settings = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build();
            if (choice != null) choice.newScan();
            search = new Search(scanner, probe);
            // A scan event marks the end of the current link in TraceLog.
            if (tablet && !probe) events.trace("scan", "start", null);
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
        final Runnable select = this::selectPhone;
        long selectAt = Long.MAX_VALUE;
        boolean waiting;

        Search(BluetoothLeScanner scanner, boolean probe) {
            this.scanner = scanner;
            this.probe = probe;
        }

        @Override public void onScanResult(int type, ScanResult result) {
            worker.post(() -> {
                if (closed || search != this || (Build.VERSION.SDK_INT >= 26 && !result.isConnectable())) return;
                if (requiredDepth != 0 && deskPathDepth(result, serviceId) != requiredDepth) return;
                if (route != null) {
                    if (route.offer(result, probe) && !waiting) {
                        if (!probe) events.trace("found", "service", null);
                        waiting = true;
                        worker.postDelayed(deadline, AutoRoute.COLLECT_MS);
                    }
                    return;
                }
                BluetoothDevice device = result.getDevice();
                if (choice != null && choice.automatic()) {
                    long now = SystemClock.uptimeMillis();
                    int delay = choice.offer(device, advertisedDepth(result, serviceId), result.getRssi(), now);
                    if (delay >= 0 && now + delay < selectAt) {
                        worker.removeCallbacks(select);
                        selectAt = now + delay;
                        if (delay == 0) selectPhone();
                        else worker.postDelayed(select, delay);
                    }
                    return;
                }
                if (tablet) events.trace("found", "service", null);
                boolean fresh = choice == null || choice.seen(device, SystemClock.uptimeMillis());
                if (probe) {
                    if (fresh) stopScan();
                } else if (fresh) {
                    found(device);
                } else if (!waiting) {
                    // Allow another peer to advertise before reconnecting
                    // to the same one. Keep the original deadline as a cap.
                    waiting = true;
                    worker.postDelayed(deadline, 2000);
                }
            });
        }

        private void found(BluetoothDevice device) {
            if (tablet && Build.VERSION.SDK_INT < 26) {
                stopScan();
                // Leave a gap for the old controller to stop scanning.
                worker.postDelayed(() -> { if (!closed && link == null) connect(device); }, 750);
            } else connect(device);
        }

        // A probe never switches mid-packet. A fresh authenticated receipt
        // can still cancel the switch until the next complete request starts.
        private boolean selectPhone() {
            if (closed || search != this) return false;
            selectAt = Long.MAX_VALUE;
            long now = SystemClock.uptimeMillis();
            BluetoothDevice best = choice.next(now);
            if (best == null) return false;
            if (probe) {
                choice.seen(best, now);
                stopScan();
            } else found(best);
            return true;
        }

        private void finish() {
            if (closed || search != this) return;
            if (choice != null && choice.automatic() && selectPhone()) return;
            if (probe) {
                stopScan();
                return;
            }
            if (route != null) {
                BluetoothDevice parent = route.next();
                if (parent != null) {
                    found(parent);
                    return;
                }
            }
            BluetoothDevice fallback = choice == null ? null : choice.candidate(SystemClock.uptimeMillis());
            if (tablet) events.trace("error", "scan_timeout", null);
            if (fallback == null) reset("retry");
            else connect(fallback);
        }

        @Override public void onScanFailed(int code) {
            worker.post(() -> {
                if (!closed && search == this) {
                    if (tablet) events.trace("error", "scan_" + code, null);
                    if (code == SCAN_FAILED_SCANNING_TOO_FREQUENTLY) SCANS.throttled(SystemClock.uptimeMillis());
                    if (probe) {
                        stopScan();
                        if (choice != null) choice.forgetCandidate();
                        if (route != null) route.candidates.clear();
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
        if (tablet || choice != null) watch = new PeerWatch(device);
        request(() -> {
            link = Build.VERSION.SDK_INT >= 26
                    ? device.connectGatt(context, false, this, BluetoothDevice.TRANSPORT_LE,
                        BluetoothDevice.PHY_LE_1M_MASK, worker)
                    : device.connectGatt(context, false, this, BluetoothDevice.TRANSPORT_LE);
            return link != null;
        });
    }

    // Optional, system-wide GATT profile snapshot, independent of the
    // callbacks on this client. Only trust disappearance after seeing the
    // peer here. Traffic and failed reads both interrupt a run of misses.
    private final class PeerWatch implements Runnable {
        private final BluetoothDevice peer;
        private Method devices;
        private int profile;
        private int missed = -1;

        PeerWatch(BluetoothDevice peer) {
            this.peer = peer;
            // Bind the public API only where the host exposes the GATT profile.
            try {
                profile = BluetoothProfile.class.getField("GATT").getInt(null);
                devices = BluetoothManager.class.getMethod("getConnectedDevices", int.class);
            } catch (ReflectiveOperationException | SecurityException unavailable) {
                devices = null;
            }
        }

        void progress() {
            if (missed > 0) missed = 0;
        }

        @Override public void run() {
            if (closed || watch != this || devices == null) return;
            try {
                BluetoothManager manager = context.getSystemService(BluetoothManager.class);
                List<?> connected = (List<?>) devices.invoke(manager, profile);
                if (connected == null) progress();
                else if (connected.contains(peer)) missed = 0;
                else if (missed >= 0) missed++;
            } catch (ReflectiveOperationException | RuntimeException unavailable) {
                progress();
            }
            if (missed >= MISSING_CHECKS) {
                if (tablet) events.trace("error", "peer_missing", null);
                reset("retry");
            } else worker.postDelayed(this, PEER_CHECK_MS);
        }
    }

    // Transport operations have a deadline. An idle registered link does
    // not need traffic. Only a response from the current GATT can advance it.
    private void request(BooleanSupplier operation) {
        if (closed) return;
        worker.removeCallbacks(timeout);
        if (attempt(operation)) worker.postDelayed(timeout, TIMEOUT_MS);
    }

    private boolean attempt(BooleanSupplier operation) {
        try {
            if (operation.getAsBoolean()) return true;
            reset("retry");
        } catch (SecurityException denied) {
            reset("permission");
        } catch (IllegalStateException | IllegalArgumentException unavailable) {
            reset("retry");
        }
        return false;
    }

    // API 24–25 cannot accept a Handler in connectGatt. Make their callbacks
    // obey the same serialized lifetime as modern Android callbacks.
    private boolean defer(Runnable action) {
        if (closed) return true;
        if (Build.VERSION.SDK_INT >= 26 || worker.getLooper().isCurrentThread()) return false;
        worker.post(action);
        return true;
    }

    @Override public void onConnectionStateChange(BluetoothGatt gatt, int status, int state) {
        if (defer(() -> onConnectionStateChange(gatt, status, state))) return;
        if (closed || link != gatt) return;
        if (status != BluetoothGatt.GATT_SUCCESS || state != BluetoothProfile.STATE_CONNECTED) {
            if (tablet) events.trace("disconnect", "gatt_" + status, channel == null ? null : channel.current());
            reset("retry");
            return;
        }
        if (!discoveryStarted) {
            if (tablet) events.trace("connect", "ok", null);
            discoveryStarted = true;
            request(gatt::discoverServices);
        }
    }

    @Override public void onServiceChanged(BluetoothGatt gatt) {
        if (!closed && link == gatt) reset("retry");
    }

    @Override public void onServicesDiscovered(BluetoothGatt gatt, int status) {
        if (defer(() -> onServicesDiscovered(gatt, status))) return;
        if (closed || link != gatt || !discoveryStarted || tx != null) return;
        if (tablet) events.trace(status == 0 ? "discover" : "error", "discover_" + status, null);
        request(() -> {
            if (status != BluetoothGatt.GATT_SUCCESS) return false;
            BluetoothGattService service = gatt.getService(serviceId);
            if (service == null) {
                if (tablet) events.trace("error", "service_missing", null);
                return false;
            }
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
        if (Build.VERSION.SDK_INT >= 33) return submit(() -> link.writeDescriptor(subscription, value), 0);
        return subscription.setValue(value) && link.writeDescriptor(subscription);
    }

    @Override public void onDescriptorWrite(BluetoothGatt gatt, BluetoothGattDescriptor descriptor, int status) {
        if (defer(() -> onDescriptorWrite(gatt, descriptor, status))) return;
        if (closed || link != gatt || descriptor != subscription || (channel != null && afterSubscribe == null)) return;
        if (tablet) events.trace(status == 0 ? "subscribe" : "error",
                (afterSubscribe == null ? "subscribe_" : "renew_") + status, null);
        if (deferredWrite != null) return;
        if (status != BluetoothGatt.GATT_SUCCESS) {
            reset("retry");
            return;
        }
        if (afterSubscribe != null) {
            byte[] first = afterSubscribe;
            afterSubscribe = null;
            writeFragment(first);
            return;
        }
        channel = new CentralChannel(role);
        byte[] header = channel.registration();
        write(route == null ? header : route.registration(header));
    }

    // Only the synchronous BUSY result guarantees the write never started.
    // Keep the channel head, route decision and original operation deadline.
    private boolean submit(IntSupplier write, int retries) {
        int status = write.getAsInt();
        if (status == BluetoothStatusCodes.ERROR_MISSING_BLUETOOTH_CONNECT_PERMISSION) throw new SecurityException();
        if (status == BluetoothStatusCodes.SUCCESS) return true;
        if (status != WRITE_REQUEST_BUSY || choice == null || retries >= WRITE_BACKOFF_MS.length) return false;
        deferredWrite = new Runnable() {
            @Override public void run() {
                if (closed || deferredWrite != this) return;
                deferredWrite = null;
                attempt(() -> submit(write, retries + 1));
            }
        };
        worker.postDelayed(deferredWrite, WRITE_BACKOFF_MS[retries]);
        return true;
    }

    // An intermediary cannot tell whether two encrypted frames belong
    // together. Each needs its own evidence of continuous retries.
    private static final class Retry {
        final String packet;
        final long first;
        long last;

        Retry(String packet, long now) {
            this.packet = packet;
            first = last = now;
        }

        boolean active(long now) { return now - last <= RETRY_GAP_MS; }

        boolean matches(String value, long now) { return packet.equals(value) && active(now); }
    }

    private void clearSilence() {
        Arrays.fill(recent, null);
        Arrays.fill(previous, null);
        renewed = false;
        if (route != null && nextShortcut != 0) {
            stopScan();
            route.candidates.clear();
            nextShortcut = 0;
        }
    }

    // Keep at most two series per slot, most recently written first.
    // A different packet cannot keep an older series alive.
    private long retryDuration(int slot, String packet, long now) {
        Retry current = recent[slot];
        if (current == null || !current.matches(packet, now)) {
            Retry alternate = previous[slot];
            if (alternate == null || !alternate.matches(packet, now)) {
                Retry other = recent[1 - slot];
                if (other == null || !other.active(now)) {
                    // A new series may start its own repair. Do not let an
                    // already serviced series immediately repeat it.
                    if (renewed) current = null;
                    clearSilence();
                }
                alternate = new Retry(packet, now);
            }
            previous[slot] = current != null && current.active(now) ? current : null;
            recent[slot] = alternate;
            current = alternate;
        }
        current.last = now;
        return now - current.first;
    }

    private boolean repairReturn(int slot, String packet, byte[] first) {
        long now = SystemClock.uptimeMillis();
        long silent = retryDuration(slot, packet, now);
        if (silent < RETURN_GRACE_MS) return false;
        if (!renewed) {
            // Keep the registered channel and its queue. While this descriptor
            // is outstanding the head still owns the first fragment.
            renewed = true;
            afterSubscribe = first;
            request(() -> link.setCharacteristicNotification(rx, true) && subscribe());
            return true;
        }
        if (route != null && requiredDepth == 0 && route.current.path.length == 9
                && silent >= 2 * RETURN_GRACE_MS && search == null) {
            if (now >= nextShortcut) {
                nextShortcut = now + SHORTCUT_INTERVAL_MS;
                route.candidates.clear();
                scan(true);
                return channel == null;
            }
            if (!route.candidates.isEmpty()
                    && SystemClock.elapsedRealtime() - route.candidates.get(0).seen < AutoRoute.FRESH_MS) {
                // Use the ordinary loss path to withdraw the old entrance,
                // revalidate the advertised path and wait for fresh retries.
                events.trace("found", "shortcut", null);
                reset("retry");
                return true;
            }
        }
        return false;
    }

    private void write(byte[] value) {
        if (value == null) return;
        String request = channel.startingPacket();
        if (choice != null && request != null) {
            // The automatic phone owns one alert per session. Its SOS and
            // optional fix share the same route and authenticated replies.
            // Use the first frame only as a key, never for the actual write.
            if (choice.automatic()) {
                if (phoneRequest == null) phoneRequest = request;
                request = phoneRequest;
            }
            long now = SystemClock.uptimeMillis();
            if (choice.beginRequest(request, now)) stopScan();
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
        if (request != null && ((choice != null && choice.automatic()) || (route != null && route.mode == 0x72))
                && repairReturn(channel.current().slot, request, value)) return;
        writeFragment(value);
    }

    @SuppressWarnings("deprecation")
    private void writeFragment(byte[] value) {
        request(() -> {
            int type = BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT;
            if (Build.VERSION.SDK_INT >= 33) return submit(() -> link.writeCharacteristic(tx, value, type), 0);
            tx.setWriteType(type);
            return tx.setValue(value) && link.writeCharacteristic(tx);
        });
    }

    @Override public void onCharacteristicWrite(BluetoothGatt gatt, BluetoothGattCharacteristic target, int status) {
        if (defer(() -> onCharacteristicWrite(gatt, target, status))) return;
        if (closed || link != gatt || target != tx || channel == null || afterSubscribe != null
                || deferredWrite != null) return;
        if (status != BluetoothGatt.GATT_SUCCESS) {
            if (tablet) events.trace("error", "write_" + status, channel.current());
            reset("retry");
            return;
        }
        worker.removeCallbacks(timeout);
        if (watch != null) watch.progress();
        boolean registering = !channel.ready();
        if (tablet && registering) events.trace("register", "ok", null);
        if (route != null && channel.releasing()) events.trace("release", "ok", null);
        if (tablet && channel.lastPart()) events.trace("write", "ok", channel.current());
        byte[] next = channel.written();
        if (registering) {
            if (route != null) route.accepted();
            if (role == 1) {
                registeredOnce = true;
                failedDiscoveries = 0;
            }
            events.status(role == Frame.COMBINED ? 7 : 1 << role, 0, "ready");
            if (watch != null) worker.post(watch);
        }
        if (next != null) write(next);
        else scheduleSignal();
    }

    // Both the tablet client and the grouped phone register as COMBINED.
    // Give queued sends priority. No polling and no RSSI work in the frame queue.
    private void scheduleSignal() {
        if (role != Frame.COMBINED || closed || readingSignal || channel == null || channel.busy()
                || SystemClock.elapsedRealtime() < nextSample) return;
        worker.removeCallbacks(sample);
        worker.postDelayed(sample, RSSI_IDLE_MS);
    }

    private void readSignal() {
        if (closed || channel == null || !channel.ready() || channel.busy()) return;
        nextSample = SystemClock.elapsedRealtime() + RSSI_INTERVAL_MS;
        try {
            readingSignal = link.readRemoteRssi();
        } catch (RuntimeException unavailable) {
            // Optional controller measurement. Never reset a link or its write deadline.
            readingSignal = false;
        }
    }

    @Override public void onReadRemoteRssi(BluetoothGatt gatt, int rssi, int status) {
        if (defer(() -> onReadRemoteRssi(gatt, rssi, status))) return;
        if (closed || link != gatt || !readingSignal) return;
        // Android supplies no request ID. Keep one outstanding until its callback
        // or disconnect, even if the sample is already too old to report.
        readingSignal = false;
        if (status != BluetoothGatt.GATT_SUCCESS || SystemClock.elapsedRealtime() >= nextSample
                || rssi < -127 || rssi > 20) return;
        try {
            events.signal(rssi);
        } catch (RuntimeException ignored) {
            // A failed diagnostic sink must not stop the transport worker.
        }
    }

    @SuppressWarnings("deprecation")
    @Override public void onCharacteristicChanged(BluetoothGatt gatt, BluetoothGattCharacteristic source) {
        if (Build.VERSION.SDK_INT < 33) {
            byte[] value = source.getValue();
            onCharacteristicChanged(gatt, source, value == null ? null : value.clone());
        }
    }

    @Override public void onCharacteristicChanged(BluetoothGatt gatt, BluetoothGattCharacteristic source, byte[] value) {
        if (defer(() -> onCharacteristicChanged(gatt, source, value))) return;
        if (closed || link != gatt || source != rx || channel == null) return;
        Frame frame = channel.notification(value);
        if (frame != null) {
            if (watch != null) watch.progress();
            if (route != null) clearSilence();
            if (choice != null) choice.received(frame.packet);
            events.packet(channel.receivingPort(), frame.slot, frame.packet);
            scheduleSignal();
        } else if (role == Frame.COMBINED) worker.removeCallbacks(sample);
    }

    private void stopScan() {
        Search active = search;
        if (active == null) return;
        search = null;
        worker.removeCallbacks(active.deadline);
        worker.removeCallbacks(active.select);
        try { active.scanner.stopScan(active); } catch (IllegalStateException | SecurityException ignored) {}
    }

    private void release() {
        worker.removeCallbacks(timeout);
        if (deferredWrite != null) worker.removeCallbacks(deferredWrite);
        deferredWrite = null;
        if (watch != null) worker.removeCallbacks(watch);
        watch = null;
        afterSubscribe = null;
        phoneRequest = null;
        Arrays.fill(recent, null);
        Arrays.fill(previous, null);
        renewed = false;
        nextShortcut = 0;
        worker.removeCallbacks(sample);
        readingSignal = false;
        nextSample = 0;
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
        boolean failedDiscovery = role == 1 && "retry".equals(status) && discoveryStarted && tx == null;
        // After a shared outage, stagger only the second failure since ready.
        boolean stagger = failedDiscovery && registeredOnce && ++failedDiscoveries == 2;
        release();
        if (closed) return;
        events.status(0, 0, status);
        if ("unsupported".equals(status) || "permission".equals(status)) close();
        else {
            BluetoothDevice other = route != null ? route.lost()
                    : choice != null && choice.automatic() && "retry".equals(status)
                        ? choice.next(SystemClock.uptimeMillis()) : null;
            if (other == null) {
                long retryMs = stagger ? 3000 : 1500;
                if (failedDiscovery && !registeredOnce && ++failedDiscoveries == 1) {
                    // Offset only B's first cold rescan, after the scan floor.
                    // Half the known-peer wait also separates retries when
                    // only one phone sees the relay under a new identity.
                    retryMs = Math.max(retryMs, scanStarted + 7000 - SystemClock.uptimeMillis()) + 1000;
                }
                worker.postDelayed(retry, retryMs);
            } else worker.postDelayed(() -> {
                if (closed) return;
                events.status(0, 0, "dial");
                connect(other);
            }, 250);
        }
    }
}
