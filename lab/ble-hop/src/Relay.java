package ro.voost.blehop;

import android.bluetooth.*;
import android.bluetooth.le.*;
import android.os.Build;
import android.os.ParcelUuid;
import java.io.IOException;
import java.util.Arrays;

@SuppressWarnings("deprecation")
final class Relay extends Ble {
    private final BleRelayProtocol<BluetoothDevice> links = new BleRelayProtocol<>();
    private final BluetoothGattCharacteristic output =
            new BluetoothGattCharacteristic(NOTIFY, BluetoothGattCharacteristic.PROPERTY_NOTIFY, 0);
    private BluetoothLeAdvertiser advertiser;
    private Runnable stopSet;
    private BluetoothGattServer server;
    private int packets, returned;
    private final Runnable stalled = () -> events.fail("notificare_expirată");

    Relay(Main main, BluetoothAdapter adapter, boolean codedDiscovery) {
        super(main, adapter, codedDiscovery);
    }

    void start() {
        if (codedDiscovery && !canDiscoverCoded()) { events.fail("coded_indisponibil"); return; }
        advertiser = adapter.getBluetoothLeAdvertiser();
        if (advertiser == null) { events.fail("anunț_indisponibil"); return; }
        BluetoothGattService service = new BluetoothGattService(SERVICE, BluetoothGattService.SERVICE_TYPE_PRIMARY);
        service.addCharacteristic(new BluetoothGattCharacteristic(WRITE,
                BluetoothGattCharacteristic.PROPERTY_WRITE | BluetoothGattCharacteristic.PROPERTY_READ,
                BluetoothGattCharacteristic.PERMISSION_WRITE | BluetoothGattCharacteristic.PERMISSION_READ));
        output.addDescriptor(new BluetoothGattDescriptor(CCCD, BluetoothGattDescriptor.PERMISSION_WRITE
                | BluetoothGattDescriptor.PERMISSION_READ));
        service.addCharacteristic(output);
        server = context.getSystemService(BluetoothManager.class).openGattServer(context, callback);
        if (server == null || !server.addService(service)) events.fail("gatt_indisponibil");
    }

    private final AdvertiseCallback advertising = new AdvertiseCallback() {
        @Override public void onStartSuccess(AdvertiseSettings settings) {
            post(() -> events.note("releu=activ"));
        }
        @Override public void onStartFailure(int code) {
            post(() -> events.fail("anunț_" + code));
        }
    };

    // Keep API 26 callback types out of the class loaded on API 25.
    private static final class CodedSet extends AdvertisingSetCallback {
        private final Relay relay;

        CodedSet(Relay relay) { this.relay = relay; }

        void start(AdvertiseData data) {
            AdvertisingSetParameters params = new AdvertisingSetParameters.Builder()
                    .setLegacyMode(false).setScannable(false).setConnectable(true)
                    .setPrimaryPhy(BluetoothDevice.PHY_LE_CODED)
                    .setSecondaryPhy(BluetoothDevice.PHY_LE_CODED)
                    .setInterval(AdvertisingSetParameters.INTERVAL_LOW)
                    .setTxPowerLevel(AdvertisingSetParameters.TX_POWER_HIGH).build();
            relay.events.note("anunț=cerut legacy=false primary=Coded secondary=Coded");
            relay.stopSet = () -> relay.advertiser.stopAdvertisingSet(this);
            relay.advertiser.startAdvertisingSet(params, data, null, null, null, this);
        }

        @Override public void onAdvertisingSetStarted(AdvertisingSet set, int txPower, int status) {
            relay.post(() -> {
                if (status != ADVERTISE_SUCCESS || set == null) relay.events.fail("anunț_extins_" + status);
                else relay.events.note("releu=activ anunț=extins tx_dbm=" + txPower);
            });
        }

        @Override public void onAdvertisingSetStopped(AdvertisingSet set) {
            relay.post(() -> relay.events.fail("anunț_extins_oprit"));
        }
    }

    private void respond(BluetoothDevice d, int id, boolean ok, byte[] bytes) {
        if (!server.sendResponse(d, id, ok ? 0 : BluetoothGatt.GATT_REQUEST_NOT_SUPPORTED, 0, bytes))
            events.fail("răspuns_gatt");
    }

    private final BluetoothGattServerCallback callback = new BluetoothGattServerCallback() {
        @Override public void onServiceAdded(int status, BluetoothGattService service) {
            post(() -> {
                if (status != 0 || !SERVICE.equals(service.getUuid())) { events.fail("serviciu_" + status); return; }
                AdvertiseData data = new AdvertiseData.Builder().addServiceUuid(new ParcelUuid(SERVICE))
                        .setIncludeDeviceName(false).build();
                if (codedDiscovery) {
                    new CodedSet(Relay.this).start(data);
                    return;
                }
                advertiser.startAdvertising(new AdvertiseSettings.Builder().setConnectable(true)
                        .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
                        .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH).build(), data, advertising);
            });
        }

        @Override public void onConnectionStateChange(BluetoothDevice d, int status, int state) {
            post(() -> {
                if (status == 0 && state == BluetoothProfile.STATE_CONNECTED) links.connect(d);
                else if (status != 0 || state == BluetoothProfile.STATE_DISCONNECTED) {
                    if (links.subscribed(d)) events.note("releu=deconectat");
                    links.disconnect(d);
                }
            });
        }

        @Override public void onCharacteristicReadRequest(BluetoothDevice d, int id, int offset,
                BluetoothGattCharacteristic c) {
            post(() -> respond(d, id, offset == 0 && WRITE.equals(c.getUuid()), new byte[] {(byte) capabilities(adapter)}));
        }

        @Override public void onDescriptorReadRequest(BluetoothDevice d, int id, int offset,
                BluetoothGattDescriptor desc) {
            post(() -> respond(d, id, offset == 0 && CCCD.equals(desc.getUuid()), links.subscribed(d)
                    ? BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE : BluetoothGattDescriptor.DISABLE_NOTIFICATION_VALUE));
        }

        @Override public void onDescriptorWriteRequest(BluetoothDevice d, int id, BluetoothGattDescriptor desc,
                boolean prepared, boolean response, int offset, byte[] bytes) {
            boolean enable = Arrays.equals(bytes, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
            boolean disable = Arrays.equals(bytes, BluetoothGattDescriptor.DISABLE_NOTIFICATION_VALUE);
            post(() -> {
                boolean ok = response && !prepared && offset == 0 && CCCD.equals(desc.getUuid()) && (enable || disable);
                if (ok && !links.subscribe(d, enable)) {
                    if (enable) links.connect(d);
                    ok = links.subscribe(d, enable);
                }
                if (response) respond(d, id, ok, null);
            });
        }

        @Override public void onCharacteristicWriteRequest(BluetoothDevice d, int id, BluetoothGattCharacteristic c,
                boolean prepared, boolean response, int offset, byte[] bytes) {
            byte[] copy = bytes == null ? null : bytes.clone();
            post(() -> {
                if (prepared || !response || offset != 0 || !WRITE.equals(c.getUuid())
                        || (copy != null && copy.length == 2 && copy[1] != Frame.COMBINED)) {
                    links.abort(d);
                    if (response) respond(d, id, false, null);
                    return;
                }
                try {
                    Frame frame = links.write(d, copy);
                    respond(d, id, true, null);
                    if (closed) return;
                    if (copy.length == 2) {
                        events.note("releu=legat");
                        if (Build.VERSION.SDK_INT >= 26) {
                            try { server.readPhy(d); }
                            catch (RuntimeException unavailable) { events.note("phy=indisponibil"); }
                        }
                    }
                    if (frame == null) return;
                    packets++;
                    if (!links.offer(frame.destination(links.sendingPort(d)), frame)) {
                        events.note("releu=coadă_plină");
                        return;
                    }
                    pump();
                } catch (IOException bad) {
                    respond(d, id, false, null);
                }
            });
        }

        @Override public void onNotificationSent(BluetoothDevice d, int status) {
            post(() -> {
                if (!links.sent(d, status == 0)) return;
                handler.removeCallbacks(stalled);
                if (status != 0) events.note("notificare=" + status);
                else if (last) {
                    returned++;
                    events.note("intrări=" + packets + " retururi=" + returned);
                }
                pump();
            });
        }

        @Override public void onPhyRead(BluetoothDevice d, int tx, int rx, int status) {
            post(() -> { if (links.subscribed(d)) measured("citire", tx, rx, status); });
        }
        @Override public void onPhyUpdate(BluetoothDevice d, int tx, int rx, int status) {
            post(() -> { if (links.subscribed(d)) measured("actualizare", tx, rx, status); });
        }
    };

    private boolean last;
    private void pump() {
        BleRelayProtocol.Notification<BluetoothDevice> n = links.next();
        if (n == null) return;
        last = n.value[1] == 3;
        boolean ok = Build.VERSION.SDK_INT >= 33
                ? server.notifyCharacteristicChanged(n.device, output, false, n.value) == 0
                : output.setValue(n.value) && server.notifyCharacteristicChanged(n.device, output, false);
        if (ok) handler.postDelayed(stalled, 5000);
        else {
            links.sent(n.device, false);
            events.note("notificare=refuzată");
            pump();
        }
    }

    @Override void close() {
        closed = true;
        handler.removeCallbacksAndMessages(null);
        try {
            if (stopSet != null) stopSet.run();
            else if (!codedDiscovery && advertiser != null) advertiser.stopAdvertising(advertising);
        } catch (RuntimeException ignored) {}
        if (server == null) return;
        for (BluetoothDevice d : links.shutdown()) {
            try { server.cancelConnection(d); } catch (RuntimeException ignored) {}
        }
        try { server.close(); } catch (RuntimeException ignored) {}
    }
}
