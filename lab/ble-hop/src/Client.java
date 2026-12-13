package ro.voost.blehop;

import android.bluetooth.*;
import android.bluetooth.le.*;
import android.os.Build;
import android.os.ParcelUuid;
import android.util.Base64;
import java.util.Collections;

@SuppressWarnings("deprecation")
final class Client extends Ble implements Trial.Wire {
    final boolean high;
    final int preference;
    final CentralChannel channel = new CentralChannel(Frame.COMBINED);
    private BluetoothLeScanner scanner;
    private BluetoothGatt link;
    private BluetoothGattCharacteristic write, notify;
    private BluetoothGattDescriptor subscription;
    private boolean discovering, registered;
    String priority = "implicit", requested = "nu";
    String scanRssi = "NA";
    private int sampleRound;

    Client(Main main, BluetoothAdapter adapter, boolean high, int preference) {
        super(main, adapter);
        this.high = high;
        this.preference = preference;
        if (high) priority = "necerută";
    }

    void start() {
        scanner = adapter.getBluetoothLeScanner();
        if (scanner == null) { events.fail("scanare_indisponibilă"); return; }
        ScanFilter filter = new ScanFilter.Builder().setServiceUuid(new ParcelUuid(SERVICE)).build();
        scanner.startScan(Collections.singletonList(filter),
                new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), search);
        events.note("scanare=pornită");
    }

    private final ScanCallback search = new ScanCallback() {
        @Override public void onScanFailed(int code) {
            post(() -> { if (scanner != null) events.fail("scanare_" + code); });
        }
        @Override public void onScanResult(int type, ScanResult result) {
            post(() -> {
                if (scanner == null || (Build.VERSION.SDK_INT >= 26 && !result.isConnectable())) return;
                stopScan();
                int dbm = result.getRssi();
                if (dbm >= -127 && dbm <= 20) scanRssi = Integer.toString(dbm);
                events.note("anunț=găsit rssi_scan=" + scanRssi);
                // Old controllers benefit from a gap between stopping the scan and connecting.
                handler.postDelayed(() -> run(() -> {
                    link = result.getDevice().connectGatt(context, false, callback, BluetoothDevice.TRANSPORT_LE);
                    if (link == null) events.fail("conectare");
                }), Build.VERSION.SDK_INT < 26 ? 750 : 0);
            });
        }
    };

    private void stopScan() {
        if (scanner != null) try { scanner.stopScan(search); } catch (RuntimeException ignored) {}
        scanner = null;
    }

    private final BluetoothGattCallback callback = new BluetoothGattCallback() {
        @Override public void onConnectionStateChange(BluetoothGatt g, int status, int state) {
            post(() -> {
                if (g != link) return;
                if (status != 0 || state != BluetoothProfile.STATE_CONNECTED) {
                    events.fail("deconectat_" + status);
                } else if (!discovering) {
                    discovering = true;
                    events.note("gatt=conectat");
                    if (!g.discoverServices()) events.fail("descoperire");
                }
            });
        }

        @Override public void onServicesDiscovered(BluetoothGatt g, int status) {
            post(() -> {
                if (g != link || write != null) return;
                BluetoothGattService service = g.getService(SERVICE);
                if (status != 0 || service == null) { events.fail("serviciu_" + status); return; }
                write = service.getCharacteristic(WRITE);
                notify = service.getCharacteristic(NOTIFY);
                if (write == null || notify == null || !g.readCharacteristic(write)) events.fail("caracteristici");
            });
        }

        @Override public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
            onCharacteristicRead(g, c, c.getValue() == null ? null : c.getValue().clone(), status);
        }

        @Override public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value, int status) {
            post(() -> {
                if (g != link || c != write || subscription != null) return;
                if (status != 0 || value == null || value.length != 1 || (value[0] & 1) == 0) {
                    events.fail("capabilități_" + status);
                    return;
                }
                configure(g, value[0]);
                events.note("releu_mask=" + (value[0] & 7) + " prioritate=" + priority + " preferință=" + requested);
                subscription = notify.getDescriptor(CCCD);
                byte[] enable = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE;
                if (subscription == null || !g.setCharacteristicNotification(notify, true) ||
                        !(Build.VERSION.SDK_INT >= 33 ? g.writeDescriptor(subscription, enable) == 0
                        : subscription.setValue(enable) && g.writeDescriptor(subscription))) events.fail("abonare");
            });
        }

        @Override public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) {
            post(() -> {
                if (g != link || d != subscription || registered) return;
                if (status != 0) { events.fail("abonare_" + status); return; }
                registered = true;
                write.setWriteType(BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT);
                writePart(channel.registration());
            });
        }

        @Override public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
            post(() -> {
                if (g != link || c != write || !registered) return;
                if (status != 0) { events.fail("scriere_" + status); return; }
                boolean opening = !channel.ready();
                writePart(channel.written());
                if (opening) {
                    readPhy();
                    events.ready();
                }
            });
        }

        @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {
            byte[] value = c.getValue();
            onCharacteristicChanged(g, c, value == null ? null : value.clone());
        }

        @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value) {
            post(() -> {
                if (g != link || c != notify) return;
                Frame frame = channel.notification(value);
                if (frame != null) events.receive(channel.receivingPort(), frame.slot,
                        Base64.decode(frame.packet, Base64.NO_WRAP));
            });
        }

        @Override public void onPhyRead(BluetoothGatt g, int tx, int rx, int status) {
            post(() -> { if (g == link) measured("citire", tx, rx, status); });
        }
        @Override public void onPhyUpdate(BluetoothGatt g, int tx, int rx, int status) {
            post(() -> { if (g == link) measured("actualizare", tx, rx, status); });
        }
        @Override public void onReadRemoteRssi(BluetoothGatt g, int rssi, int status) {
            post(() -> {
                if (g == link && status == 0 && rssi >= -127 && rssi <= 20)
                    events.note("rssi_legătură=" + rssi + " round=" + sampleRound);
            });
        }
    };

    private void configure(BluetoothGatt g, int remote) {
        if (high) {
            try {
                priority = g.requestConnectionPriority(BluetoothGatt.CONNECTION_PRIORITY_HIGH)
                        ? "cerută" : "refuzată";
            } catch (RuntimeException unavailable) { priority = "eroare"; }
        }
        if (preference == 0) return;
        requested = "indisponibil";
        if (Build.VERSION.SDK_INT < 26 || (capabilities(adapter) & remote & preference) == 0) return;
        try {
            g.setPreferredPhy(preference, preference, BluetoothDevice.PHY_OPTION_NO_PREFERRED);
            requested = "cerut";
        } catch (RuntimeException unavailable) { requested = "eroare"; }
    }

    private void readPhy() {
        if (Build.VERSION.SDK_INT < 26) return;
        try { link.readPhy(); }
        catch (RuntimeException unavailable) { events.note("phy=indisponibil"); }
    }

    void sample(int round) {
        if (closed || channel.busy()) return;
        readPhy();
        try {
            if (link.readRemoteRssi()) sampleRound = round;
            else events.note("rssi_legătură=NA");
        } catch (RuntimeException unavailable) { events.note("rssi_legătură=NA"); }
    }

    @Override public void send(int from, int slot, byte[] packet) {
        if (closed || !channel.ready() || channel.full()) { events.fail("coadă"); return; }
        writePart(channel.offer(from, slot, Base64.encodeToString(packet, Base64.NO_WRAP)));
    }

    private void writePart(byte[] value) {
        if (value == null) return;
        if (!(Build.VERSION.SDK_INT >= 33
                ? link.writeCharacteristic(write, value, BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT) == 0
                : write.setValue(value) && link.writeCharacteristic(write))) events.fail("scriere");
    }

    @Override void close() {
        closed = true;
        handler.removeCallbacksAndMessages(null);
        stopScan();
        if (link == null) return;
        try { link.disconnect(); } catch (RuntimeException ignored) {}
        try { link.close(); } catch (RuntimeException ignored) {}
    }
}
