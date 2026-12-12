package ro.voost.mesh;

import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattServer;
import android.bluetooth.BluetoothGattServerCallback;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.BluetoothStatusCodes;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.ParcelUuid;

import java.io.Closeable;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

// Peripheral only. The host chooses how to forward each complete incoming frame.
final class BleRelay implements Closeable {
    interface Events {
        void incoming(int fromPort, Frame frame);
        void status(int connectedMask, String state);
        default void trace(String event, String code, Frame frame) {}
        default void released(int slot) {}
        // Local desk only, after responding to each valid registration or fragment.
        default void deskContact() {}
        default void deskContact(boolean registration) { deskContact(); }
        // The extra signals are for a local BLE desk only. Any pending or
        // partial write must postpone a supervised radio intervention.
        default void deskTraffic() {}
        default void deskInspection(boolean presentAndIdle) {}
    }

    private static final UUID SERVICE = UUID.fromString("63c31e00-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID WRITE = UUID.fromString("63c31e01-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID NOTIFY = UUID.fromString("63c31e02-0b15-4f20-99e9-2b473c4e6300");
    private static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private static final int SUCCESS = BluetoothGatt.GATT_SUCCESS;
    private static final int REJECT = BluetoothGatt.GATT_REQUEST_NOT_SUPPORTED;
    private static final int CHECK_MS = 2000;
    private static final int MISSING_CHECKS = 3;
    private static final int DESK_GRACE_CHECKS = 10000 / CHECK_MS + 1;
    private static final int RECONNECT_CHECKS = 6000 / CHECK_MS;
    private static final int REFRESH_CHECKS = 30000 / CHECK_MS;

    private final Context context;
    private final Events events;
    private final UUID serviceId;
    private final byte[] path;
    private final boolean deskHere;
    private final HandlerThread thread = new HandlerThread("mesh-ble-relay");
    private Handler worker;
    private volatile boolean closed;
    private volatile Server active;
    private boolean advertisedBefore;

    BleRelay(Context context, Events events) {
        this(context, events, SERVICE);
    }

    BleRelay(Context context, Events events, UUID serviceId) {
        this(context, events, serviceId, null);
    }

    BleRelay(Context context, Events events, UUID serviceId, byte[] path) {
        this(context, events, serviceId, path, false);
    }

    BleRelay(Context context, Events events, UUID serviceId, byte[] path, boolean deskHere) {
        this.deskHere = deskHere;
        this.context = context.getApplicationContext();
        this.events = events;
        this.serviceId = serviceId;
        this.path = BleRelayProtocol.copyPath(path);
    }

    private UUID routeUuid() {
        // UUID words in big-endian order. The unused suffix stays zero.
        ByteBuffer bytes = ByteBuffer.allocate(16);
        bytes.put((byte) 0x56).put((byte) 0x52).put((byte) 0x4d).put(path);
        return new UUID(bytes.getLong(0), bytes.getLong(8));
    }

    synchronized void start() {
        if (worker != null || closed) return;
        thread.start();
        worker = new Handler(thread.getLooper());
        worker.post(this::open);
    }

    private void open() {
        if (closed) return;
        Server server = new Server();
        active = server;
        server.run(server::start);
    }

    synchronized boolean send(int destinationPort, Frame frame) {
        Server server = active;
        if (closed || server == null || !server.links.offer(destinationPort, frame)) return false;
        return server.post(server::pump);
    }

    interface Quiet { boolean stillQuiet(); }

    // T1 may still see every role in a frozen Android snapshot. Replace
    // only the connectable advertisement. Keep the server and its queues.
    synchronized void renewDeskDiscovery(Quiet guard) {
        Server server = active;
        if (!deskHere || server == null || closed) return;
        server.post(() -> {
            if (!server.deskInSnapshot || server.inFlight != null || server.advertising == null
                    || !server.advertising.started || server.links.waitingForRole()
                    || !guard.stillQuiet()) return;
            events.trace("status", "desk_readvertise", null);
            server.stopAdvertising();
            server.advertise();
        });
    }

    @Override public synchronized void close() {
        if (closed) return;
        closed = true;
        if (worker != null) worker.post(() -> {
            if (active != null) active.stop();
            thread.quit();
        });
    }

    // A restart creates new callback objects. A late reply from the old GATT
    // server cannot advance a notification on the new one.
    private final class Server extends BluetoothGattServerCallback {
        final BleRelayProtocol<BluetoothDevice> links = new BleRelayProtocol<>(path, events::released, deskHere);
        final BluetoothGattCharacteristic output = new BluetoothGattCharacteristic(
                NOTIFY, BluetoothGattCharacteristic.PROPERTY_NOTIFY, 0);
        BluetoothManager manager;
        BluetoothAdapter adapter;
        BluetoothGattServer gatt;
        Advertisement advertising;
        boolean accepting;
        final Map<BluetoothDevice, Integer> misses = new HashMap<>();
        int checksToRefresh = REFRESH_CHECKS;
        int deskGrace;
        boolean deskInSnapshot;
        boolean discoveryExtended;
        BleRelayProtocol.Notification<BluetoothDevice> inFlight;
        int lastMask = -1;

        void run(Runnable task) {
            if (closed || active != this) return;
            try {
                task.run();
            } catch (SecurityException denied) {
                fail("permission");
            } catch (IllegalStateException | IllegalArgumentException unavailable) {
                fail("retry");
            }
        }

        boolean post(Runnable task) {
            return !closed && active == this && worker.post(() -> run(task));
        }

        void start() {
            manager = context.getSystemService(BluetoothManager.class);
            adapter = manager == null ? null : manager.getAdapter();
            if (adapter == null) {
                fail(advertisedBefore ? "retry" : "unsupported");
                return;
            }
            if (!adapter.isEnabled()) {
                fail("disabled");
                return;
            }
            // A controller coming back online may not have an advertiser yet.
            // Do not repeatedly open GATT while that facility is unavailable.
            if (currentAdvertiser() == null) {
                fail("retry");
                return;
            }
            BluetoothGattService service = new BluetoothGattService(serviceId,
                    BluetoothGattService.SERVICE_TYPE_PRIMARY);
            service.addCharacteristic(new BluetoothGattCharacteristic(WRITE,
                    BluetoothGattCharacteristic.PROPERTY_WRITE, BluetoothGattCharacteristic.PERMISSION_WRITE));
            output.addDescriptor(new BluetoothGattDescriptor(CCCD,
                    BluetoothGattDescriptor.PERMISSION_READ | BluetoothGattDescriptor.PERMISSION_WRITE));
            service.addCharacteristic(output);
            gatt = manager.openGattServer(context, this);
            if (gatt == null || !gatt.addService(service)) {
                fail("retry");
                return;
            }
            worker.postDelayed(startTimeout, 10000);
        }

        @Override public void onServiceAdded(int status, BluetoothGattService service) {
            post(() -> {
                // We add exactly one service per server. A replay must not
                // replace a live advertiser or tear down registered clients.
                if (advertising != null || accepting) return;
                if (status != SUCCESS || service == null || !serviceId.equals(service.getUuid())) {
                    fail("retry");
                    return;
                }
                advertise();
            });
        }

        BluetoothLeAdvertiser currentAdvertiser() {
            try {
                return adapter.getBluetoothLeAdvertiser();
            } catch (IllegalStateException unavailable) {
                return null;
            }
        }

        void advertise() {
            try {
                BluetoothLeAdvertiser advertiser = currentAdvertiser();
                if (advertiser == null) {
                    retryAdvertising();
                    return;
                }
                advertising = new Advertisement(advertiser);
                if (accepting) worker.postDelayed(startTimeout, 10000);
                AdvertiseSettings settings = new AdvertiseSettings.Builder()
                        .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
                        .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH)
                        .setConnectable(true).build();
                AdvertiseData data = new AdvertiseData.Builder()
                        .setIncludeDeviceName(false).addServiceUuid(new ParcelUuid(serviceId)).build();
                if (path == null) {
                    advertiser.startAdvertising(settings, data, advertising);
                } else {
                    AdvertiseData scan = new AdvertiseData.Builder().setIncludeDeviceName(false)
                            .addServiceUuid(new ParcelUuid(routeUuid())).build();
                    advertiser.startAdvertising(settings, data, scan, advertising);
                }
            } catch (IllegalStateException | IllegalArgumentException unavailable) {
                retryAdvertising();
            }
        }

        // Renewing discovery never replaces the GATT callbacks of a live link.
        // A late start or failure belongs only to its own advertising attempt.
        final class Advertisement extends AdvertiseCallback {
            final BluetoothLeAdvertiser advertiser;
            boolean started;

            Advertisement(BluetoothLeAdvertiser advertiser) {
                this.advertiser = advertiser;
            }

            void stop() {
                try {
                    advertiser.stopAdvertising(this);
                } catch (SecurityException | IllegalStateException | IllegalArgumentException ignored) {}
            }

            @Override public void onStartSuccess(AdvertiseSettings settings) {
                if (!post(() -> {
                    if (advertising != this) {
                        stop();
                        return;
                    }
                    worker.removeCallbacks(startTimeout);
                    started = true;
                    advertisedBefore = true;
                    if (!accepting) worker.postDelayed(checkAdapter, CHECK_MS);
                    accepting = true;
                    checksToRefresh = REFRESH_CHECKS;
                    report();
                })) stop();
            }

            @Override public void onStartFailure(int errorCode) {
                post(() -> {
                    if (advertising != this) return;
                    events.trace("error", "advertise_" + errorCode, null);
                    if (errorCode == ADVERTISE_FAILED_FEATURE_UNSUPPORTED && !advertisedBefore)
                        fail("unsupported");
                    else retryAdvertising();
                });
            }
        }

        final Runnable retryAd = () -> run(this::advertise);

        void retryAdvertising() {
            if (!accepting || links.subscribers().isEmpty()) {
                fail("retry");
                return;
            }
            stopAdvertising();
            worker.postDelayed(retryAd, CHECK_MS);
        }

        List<BluetoothDevice> connected() {
            try {
                return manager.getConnectedDevices(BluetoothProfile.GATT_SERVER);
            } catch (RuntimeException unavailable) {
                // This optional, system-wide snapshot can be unavailable even
                // while requests and notifications on this server still work.
                return null;
            }
        }

        // Only trust the disappearance of a subscriber this API has actually
        // seen. A connection callback alone is neither a role nor a subscription.
        boolean reconcile() {
            deskInSnapshot = false;
            List<BluetoothDevice> subscribers = links.subscribers();
            if (subscribers.isEmpty()) return false;
            List<BluetoothDevice> devices = connected();
            boolean roleSeen = false;
            for (BluetoothDevice device : subscribers) {
                Integer previous = misses.get(device);
                if (devices != null && devices.contains(device)) {
                    misses.put(device, 0);
                    if (links.port(device) >= 0) roleSeen = true;
                    if (deskHere && links.port(device) == Frame.DESK) deskInSnapshot = true;
                } else if (previous == null) {
                    continue;
                } else if (devices == null || previous + 1 < MISSING_CHECKS) {
                    misses.put(device, devices == null ? 0 : previous + 1);
                } else if (deskGrace > 0 && links.port(device) == Frame.DESK) {
                    // Allow the next ten-second desk check to contradict a
                    // stale snapshot. A real disconnect still takes effect immediately.
                    continue;
                } else if (inFlight == null || !device.equals(inFlight.device)) {
                    // A pending fragment has its own five-second deadline.
                    misses.remove(device);
                    // Report the role change without inventing a GATT status.
                    links.disconnect(device);
                }
            }
            report();
            return roleSeen;
        }

        void check() {
            if (!adapter.isEnabled()) {
                fail("disabled");
                return;
            }
            int before = lastMask;
            boolean roleSeen = reconcile();
            if (deskGrace > 0) deskGrace--;
            // A role vanished without a disconnect callback. Renew discovery
            // once while the remaining branch is still usable, even if its
            // writes keep postponing the routine idle refresh.
            boolean silentLoss = roleSeen && lastMask != before;
            if (advertising != null && currentAdvertiser() == null) {
                retryAdvertising();
            } else if (silentLoss || --checksToRefresh == 0) {
                checksToRefresh = REFRESH_CHECKS;
                discoveryExtended = false;
                if (links.mask() == 0 && inFlight == null) {
                    // An abandoned CCCD write can outlive the server in a
                    // stale Android snapshot. No role can exchange data here.
                    if (!links.subscribers().isEmpty()) events.trace("error", "register_timeout", null);
                    stop();
                    open();
                    return;
                }
                // Renew only the ad, leaving GATT and its queues intact.
                if (links.waitingForRole() && advertising != null) {
                    stopAdvertising();
                    advertise();
                }
            }
            if (active == this && deskHere && !closed)
                events.deskInspection(deskInSnapshot && inFlight == null && (lastMask & (1 << Frame.DESK)) != 0);
            if (active == this) worker.postDelayed(checkAdapter, CHECK_MS);
        }

        final Runnable checkAdapter = () -> run(this::check);
        final Runnable startTimeout = () -> run(() -> {
            events.trace("error", "advertise_timeout", null);
            retryAdvertising();
        });
        final Runnable notificationTimeout = () -> run(() -> {
            events.trace("error", "notify_timeout", inFlight == null ? null : inFlight.frame);
            fail("retry");
        });

        void report() {
            if (closed || active != this || !accepting) return;
            int mask = links.mask();
            if (mask != lastMask) {
                checksToRefresh = lastMask > 0 && mask == 0 && links.subscribers().isEmpty()
                        ? RECONNECT_CHECKS : REFRESH_CHECKS;
                discoveryExtended = false;
                if ((mask & (1 << Frame.DESK)) == 0) deskGrace = 0;
                lastMask = mask;
                events.status(mask, mask == 0 ? "listen" : "ready");
            }
        }

        void fail(String state) {
            stop();
            if (closed) return;
            events.status(0, state);
            if (state.equals("retry") || state.equals("disabled")) worker.postDelayed(BleRelay.this::open, CHECK_MS);
        }

        void stopAdvertising() {
            worker.removeCallbacks(startTimeout);
            worker.removeCallbacks(retryAd);
            if (advertising != null) advertising.stop();
            advertising = null;
        }

        void stop() {
            active = null;
            worker.removeCallbacks(notificationTimeout);
            worker.removeCallbacks(checkAdapter);
            stopAdvertising();
            if (gatt == null) return;
            for (BluetoothDevice device : links.shutdown()) {
                try { gatt.cancelConnection(device); } catch (SecurityException | IllegalStateException ignored) {}
            }
            try { gatt.close(); } catch (SecurityException | IllegalStateException ignored) {}
        }

        @Override public void onConnectionStateChange(BluetoothDevice device, int status, int newState) {
            if (deskHere && active == this && !closed) events.deskTraffic();
            post(() -> {
                if (status == SUCCESS && newState == BluetoothProfile.STATE_CONNECTED) {
                    misses.remove(device);
                    links.connect(device);
                    // Allow late discovery once. Repeated raw connections
                    // without a CCCD write must not defer recovery forever.
                    if (!discoveryExtended && checksToRefresh < RECONNECT_CHECKS) {
                        checksToRefresh = RECONNECT_CHECKS;
                        discoveryExtended = true;
                    }
                    events.trace("connect", "ok", null);
                } else if (status != SUCCESS || newState == BluetoothProfile.STATE_DISCONNECTED) {
                    misses.remove(device);
                    links.disconnect(device);
                    events.trace("disconnect", "gatt_" + status, null);
                }
                report();
            });
        }

        boolean respond(BluetoothDevice device, int id, int status, int offset, byte[] value) {
            try {
                if (gatt.sendResponse(device, id, status, offset, value)) return true;
            } catch (NullPointerException lostRequest) {
                // A Sunmi V2 on Android 7.1.1 can lose the request inside
                // IBluetoothGatt.sendResponse during a reconnection. Discard
                // this server and its callbacks. Never count the frame as sent.
                events.trace("error", "response_lost", null);
                fail("retry");
                return false;
            }
            misses.remove(device);
            links.disconnect(device);
            report();
            gatt.cancelConnection(device);
            return false;
        }

        @Override public void onDescriptorReadRequest(BluetoothDevice device, int id, int offset,
                BluetoothGattDescriptor descriptor) {
            post(() -> {
                byte[] value = links.subscribed(device) ? BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
                        : BluetoothGattDescriptor.DISABLE_NOTIFICATION_VALUE;
                if (!CCCD.equals(descriptor.getUuid())) respond(device, id, REJECT, 0, null);
                else if (offset < 0 || offset > value.length) {
                    respond(device, id, BluetoothGatt.GATT_INVALID_OFFSET, 0, null);
                } else respond(device, id, SUCCESS, offset, Arrays.copyOfRange(value, offset, value.length));
            });
        }

        @Override public void onDescriptorWriteRequest(BluetoothDevice device, int id,
                BluetoothGattDescriptor descriptor, boolean prepared, boolean response, int offset, byte[] value) {
            if (deskHere && active == this && !closed) events.deskTraffic();
            boolean enable = Arrays.equals(value, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
            boolean disable = Arrays.equals(value, BluetoothGattDescriptor.DISABLE_NOTIFICATION_VALUE);
            post(() -> {
                boolean valid = !prepared && offset == 0 && CCCD.equals(descriptor.getUuid())
                        && (enable || disable);
                boolean joining = valid && enable && !links.subscribed(device);
                boolean accepted = valid && links.subscribe(device, enable);
                if (!accepted && joining && response && accepting) {
                    // A request on this server can arrive without CONNECTED.
                    // Still require a successful response and a separate registration.
                    links.connect(device);
                    accepted = links.subscribe(device, true);
                }
                if (response && !respond(device, id, accepted ? SUCCESS : REJECT, 0, null)) return;
                if (accepted) {
                    misses.remove(device);
                    if (enable) {
                        List<BluetoothDevice> devices = connected();
                        if (devices != null && devices.contains(device)) misses.put(device, 0);
                    }
                    if (joining && links.mask() == 0) {
                        checksToRefresh = REFRESH_CHECKS;
                        discoveryExtended = false;
                    }
                }
                report();
            });
        }

        @Override public void onCharacteristicReadRequest(BluetoothDevice device, int id, int offset,
                BluetoothGattCharacteristic characteristic) {
            post(() -> respond(device, id, BluetoothGatt.GATT_READ_NOT_PERMITTED, 0, null));
        }

        @Override public void onExecuteWrite(BluetoothDevice device, int id, boolean execute) {
            post(() -> {
                links.abort(device);
                respond(device, id, REJECT, 0, null);
            });
        }

        @Override public void onCharacteristicWriteRequest(BluetoothDevice device, int id,
                BluetoothGattCharacteristic characteristic, boolean prepared, boolean response, int offset, byte[] value) {
            if (deskHere && active == this && !closed) events.deskTraffic();
            byte[] copy = value == null ? null : value.clone();
            post(() -> {
                if (prepared || !response || offset != 0 || !WRITE.equals(characteristic.getUuid())
                        || (path != null && !accepting)) {
                    links.abort(device);
                    if (response) respond(device, id, REJECT, 0, null);
                    return;
                }
                Frame frame;
                try {
                    frame = links.write(device, copy);
                } catch (IOException invalid) {
                    events.trace("error", "fragment_rejected", null);
                    respond(device, id, REJECT, 0, null);
                    return;
                }
                if (!respond(device, id, SUCCESS, 0, null)) return;
                if (misses.containsKey(device)) misses.put(device, 0);
                boolean fromDesk = deskHere && links.port(device) == Frame.DESK;
                if (fromDesk) deskGrace = DESK_GRACE_CHECKS;
                // The only accepted two-byte desk write is its registration.
                // Repeating it proves contact but must not hide a missing branch.
                if (!fromDesk || copy.length != 2) checksToRefresh = REFRESH_CHECKS;
                report();
                if (fromDesk && !closed) events.deskContact(copy.length == 2);
                if (frame != null && !closed) events.incoming(links.sendingPort(device), frame);
            });
        }

        @SuppressWarnings("deprecation") // API 23–32 share a mutable characteristic.
        boolean notifyClient(BleRelayProtocol.Notification<BluetoothDevice> part) {
            if (Build.VERSION.SDK_INT >= 33) {
                int status = gatt.notifyCharacteristicChanged(part.device, output, false, part.value);
                if (status == BluetoothStatusCodes.ERROR_MISSING_BLUETOOTH_CONNECT_PERMISSION) {
                    throw new SecurityException();
                }
                return status == BluetoothStatusCodes.SUCCESS;
            }
            return output.setValue(part.value) && gatt.notifyCharacteristicChanged(part.device, output, false);
        }

        void pump() {
            BleRelayProtocol.Notification<BluetoothDevice> part;
            while ((part = links.next()) != null) {
                if (notifyClient(part)) {
                    inFlight = part;
                    worker.postDelayed(notificationTimeout, 5000);
                    return;
                }
                events.trace("drop", "notify_rejected", part.frame);
                links.sent(part.device, false);
            }
        }

        @Override public void onNotificationSent(BluetoothDevice device, int status) {
            if (deskHere && active == this && !closed) events.deskTraffic();
            post(() -> {
                if (links.sent(device, status == SUCCESS)) {
                    if (status == SUCCESS && misses.containsKey(device)) misses.put(device, 0);
                    if (inFlight != null && (status != SUCCESS || inFlight.value[1] == 3)) {
                        events.trace(status == SUCCESS ? "notify" : "error", "notify_" + status, inFlight.frame);
                    }
                    inFlight = null;
                    worker.removeCallbacks(notificationTimeout);
                    pump();
                }
            });
        }
    }
}
