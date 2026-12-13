package ro.voost.blehop;

import android.bluetooth.*;
import android.bluetooth.le.*;
import android.os.Build;
import android.os.ParcelUuid;
import android.os.SystemClock;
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
    private long scanStart;
    private String discovery = "scan_legacy=NA scan_primary=NA scan_secondary=NA";
    private String connectRequest = "nu";
    private enum Check { INITIAL, BEFORE, EXCHANGE }
    private Check pending;
    private String initial = "initial_tx=NA initial_rx=NA";
    private String before = "before_tx=NA before_rx=NA", exchange = "exchange_tx=NA exchange_rx=NA";

    Client(Main main, BluetoothAdapter adapter, boolean high, int preference, boolean codedDiscovery) {
        super(main, adapter, codedDiscovery);
        this.high = high;
        this.preference = preference;
        if (high) priority = "necerută";
    }

    void start() {
        if (codedDiscovery && !canDiscoverCoded()) { events.fail("coded_indisponibil"); return; }
        scanner = adapter.getBluetoothLeScanner();
        if (scanner == null) { events.fail("scanare_indisponibilă"); return; }
        ScanFilter filter = new ScanFilter.Builder().setServiceUuid(new ParcelUuid(SERVICE)).build();
        ScanSettings.Builder settings = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY);
        if (codedDiscovery) {
            settings.setLegacy(false).setPhy(BluetoothDevice.PHY_LE_CODED);
            events.note("scanare=cerută legacy=false phy=Coded");
            scanStart = SystemClock.elapsedRealtimeNanos();
        }
        scanner.startScan(Collections.singletonList(filter), settings.build(), search);
        events.note("scanare=pornită");
    }

    private final ScanCallback search = new ScanCallback() {
        @Override public void onScanFailed(int code) {
            post(() -> { if (scanner != null) events.fail("scanare_" + code); });
        }
        @Override public void onScanResult(int type, ScanResult result) {
            post(() -> {
                if (scanner == null || result == null) return;
                if (codedDiscovery) {
                    if (!acceptCoded(result)) return;
                } else if (Build.VERSION.SDK_INT >= 26 && !result.isConnectable()) return;
                stopScan();
                int dbm = result.getRssi();
                if (dbm >= -127 && dbm <= 20) scanRssi = Integer.toString(dbm);
                events.note("anunț=găsit rssi_scan=" + scanRssi);
                // Old controllers benefit from a gap between stopping the scan and connecting.
                handler.postDelayed(() -> run(() -> {
                    BluetoothDevice device = result.getDevice();
                    if (codedDiscovery) {
                        BluetoothManager manager = context.getSystemService(BluetoothManager.class);
                        if (manager.getConnectionState(device, BluetoothProfile.GATT) != BluetoothProfile.STATE_DISCONNECTED) {
                            events.fail("gatt_deja_conectat");
                            return;
                        }
                        connectRequest = "Coded";
                        events.note("connect_phy_request=Coded");
                        link = device.connectGatt(context, false, callback, BluetoothDevice.TRANSPORT_LE,
                                BluetoothDevice.PHY_LE_CODED_MASK, handler);
                    } else link = device.connectGatt(context, false, callback, BluetoothDevice.TRANSPORT_LE);
                    if (link == null) events.fail("conectare");
                }), Build.VERSION.SDK_INT < 26 ? 750 : 0);
            });
        }
    };

    private boolean acceptCoded(ScanResult result) {
        ScanRecord record = result.getScanRecord();
        boolean matches = record != null && record.getServiceUuids() != null
                && record.getServiceUuids().stream().anyMatch(id -> id != null && SERVICE.equals(id.getUuid()));
        boolean fresh = result.getTimestampNanos() >= scanStart;
        int primary = result.getPrimaryPhy(), secondary = result.getSecondaryPhy();
        boolean ok = matches && fresh && result.isConnectable() && !result.isLegacy()
                && primary == BluetoothDevice.PHY_LE_CODED && secondary == BluetoothDevice.PHY_LE_CODED;
        String report = "scan_legacy=" + result.isLegacy() + " scan_primary=" + phy(primary)
                + " scan_secondary=" + phy(secondary);
        events.note("raport=" + (ok ? "acceptat" : "ignorat") + " " + report + " connectable="
                + result.isConnectable() + " service=" + matches + " fresh=" + fresh);
        if (ok) discovery = report;
        return ok;
    }

    String evidence() {
        return codedDiscovery ? " " + discovery + " connect_phy_request=" + connectRequest
                + " " + initial + " " + before + " " + exchange : "";
    }

    String priorityLabel() {
        if (!high) return "Prioritate obișnuită";
        switch (priority) {
            case "cerută": return "Prioritate mare · cerere acceptată";
            case "refuzată": return "Prioritate mare · cerere refuzată";
            case "eroare": return "Prioritate mare · eroare la cerere";
            default: return "Prioritate mare · cerere netrimisă";
        }
    }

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
                    if (codedDiscovery) checkPhy(Check.INITIAL);
                    else discover();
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
                if (g != link || c != write || subscription != null || pending != null) return;
                if (status != 0 || value == null || value.length != 1 || (value[0] & 1) == 0) {
                    events.fail("capabilități_" + status);
                    return;
                }
                configure(g, value[0]);
                events.note("releu_mask=" + (value[0] & 7) + " prioritate=" + priority + " preferință=" + requested);
                if (codedDiscovery && !"cerut".equals(requested)) { events.fail("phy_refuzat"); return; }
                // Finish checking the PHY request before starting a descriptor write.
                if (codedDiscovery) checkPhy(Check.BEFORE);
                else subscribe();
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
                    if (!codedDiscovery) readPhy();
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
            post(() -> {
                if (g != link) return;
                measured("citire", tx, rx, status);
                if (pending == null) return;
                Check phase = pending;
                pending = null;
                if (status == 0) {
                    if (phase == Check.INITIAL) initial = "initial_tx=" + phy(tx) + " initial_rx=" + phy(rx);
                    else if (phase == Check.EXCHANGE) exchange = "exchange_tx=" + phy(tx) + " exchange_rx=" + phy(rx);
                    else before = "before_tx=" + phy(tx) + " before_rx=" + phy(rx);
                }
                if (!confirmed(tx, rx, status)) return;
                if (phase == Check.INITIAL) discover();
                else if (phase == Check.BEFORE) subscribe();
                else events.receipts();
            });
        }
        @Override public void onPhyUpdate(BluetoothGatt g, int tx, int rx, int status) {
            post(() -> {
                if (g != link) return;
                measured("actualizare", tx, rx, status);
                if (codedDiscovery) confirmed(tx, rx, status);
            });
        }
        @Override public void onReadRemoteRssi(BluetoothGatt g, int rssi, int status) {
            post(() -> {
                if (g == link && status == 0 && rssi >= -127 && rssi <= 20)
                    events.note("rssi_legătură=" + rssi + " round=" + sampleRound);
            });
        }
    };

    private boolean confirmed(int tx, int rx, int status) {
        if (status == 0 && tx == BluetoothDevice.PHY_LE_CODED && rx == BluetoothDevice.PHY_LE_CODED) return true;
        events.fail("phy_neconfirmat");
        return false;
    }

    private void discover() {
        if (!link.discoverServices()) events.fail("descoperire");
    }

    private void subscribe() {
        subscription = notify.getDescriptor(CCCD);
        byte[] enable = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE;
        if (subscription == null || !link.setCharacteristicNotification(notify, true) ||
                !(Build.VERSION.SDK_INT >= 33 ? link.writeDescriptor(subscription, enable) == 0
                : subscription.setValue(enable) && link.writeDescriptor(subscription))) events.fail("abonare");
    }

    void checkExchange() { checkPhy(Check.EXCHANGE); }

    private void checkPhy(Check phase) {
        pending = phase;
        events.note("citire_phy=" + phase);
        try { link.readPhy(); }
        catch (RuntimeException unavailable) { events.fail("phy_indisponibil"); }
    }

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
