package ro.voost.mesh;

import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.content.Context;
import android.os.Build;
import android.os.ParcelUuid;
import android.os.SystemClock;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

// Exercise the same participant mode as MainActivity. Only the API calls,
// advertisements, app verdict and elapsed time are simulated here.
public final class PhonePathTest implements Radio.Events {
    private static final UUID ROOT = UUID.fromString("56524d72-0000-0001-0000-000000000000");
    private static final UUID MID = UUID.fromString("56524d72-0000-0001-0000-000200000000");
    private static final UUID FAR = UUID.fromString("56524d72-0000-0001-0000-000200000003");
    private static final UUID ECHO = UUID.fromString("56524d71-0000-0001-0000-000000000000");
    private static final String REQUEST = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789==";
    private static final String REPLY = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ01234567+/==";
    private final Context context = new Context();
    private final BluetoothAdapter adapter = context.manager.getAdapter();
    private final BluetoothLeScanner scanner = adapter.getBluetoothLeScanner();
    private final Central phone = new Central(context, 0, this);
    private final BluetoothDevice a = new BluetoothDevice(), b = new BluetoothDevice(), c = new BluetoothDevice();
    private final List<String> statuses = new ArrayList<>();
    private BluetoothGatt link;
    private BleRelayProtocol<Integer> relay;
    private String notification;

    private PhonePathTest(boolean enabled) {
        SystemClock.advance(30000);
        adapter.enabled = enabled;
        phone.requireDeskPath(0);
        phone.start();
    }

    @Override public void status(int mask, int count, String state) {
        assert mask == ("ready".equals(state) ? 1 : 0);
        statuses.add(state);
    }

    @Override public void packet(int port, int slot, String packet) {
        assert port == 0 && slot == 0;
        notification = packet;
    }

    private void hear(BluetoothDevice device, int dbm, UUID... routes) {
        List<ParcelUuid> ids = new ArrayList<>();
        ids.add(new ParcelUuid(ScanFilter.service));
        for (UUID id : routes) ids.add(new ParcelUuid(id));
        assert scanner.active != null;
        scanner.active.onScanResult(1, new ScanResult(device, new ScanRecord(ids), dbm));
    }

    private void register(BluetoothDevice device, int status) throws Exception {
        link = device.link;
        assert link != null && !link.closed && scanner.active == null;
        phone.onConnectionStateChange(link, 0, 2);
        phone.onServicesDiscovered(link, 0);
        phone.onDescriptorWrite(link, link.service.rx.cccd, 0);
        assert Arrays.equals(link.pending, new byte[] {(byte) 0xf0, 0});
        relay = new BleRelayProtocol<>();
        relay.connect(0);
        assert relay.subscribe(0, true);
        if (status == 0) relay.write(0, link.pending);
        link.pending = null;
        phone.onCharacteristicWrite(link, link.service.tx, status);
        assert link.closed == (status != 0);
    }

    private void send() throws Exception {
        phone.send(0, 0, REQUEST);
        for (int i = 0; i < 4; i++) {
            assert link.pending != null && link.pending[1] == i;
            Frame frame = relay.write(0, link.pending);
            if (i == 3) assert frame != null && REQUEST.equals(frame.packet);
            link.pending = null;
            phone.onCharacteristicWrite(link, link.service.tx, 0);
        }
    }

    private void notifyPhone(String value) throws Exception {
        assert relay.offer(0, Frame.data(0, value));
        notification = null;
        for (int i = 0; i < 4; i++) {
            byte[] part = relay.next().value;
            if (Build.VERSION.SDK_INT >= 33) phone.onCharacteristicChanged(link, link.service.rx, part);
            else {
                link.service.rx.setValue(part);
                phone.onCharacteristicChanged(link, link.service.rx);
            }
            relay.sent(0, true);
        }
        assert value.equals(notification);
    }

    private static void order() throws Exception {
        for (String sequence : new String[] {"012", "021", "102", "120", "201", "210"}) {
            for (int winner = 0; winner < 3; winner++) {
                PhonePathTest test = new PhonePathTest(true);
                BluetoothDevice[] devices = {test.a, test.b, test.c};
                UUID[] paths = {ROOT, MID, FAR};
                int[] strength = new int[][] {{-70, -58, -46}, {-89, -53, -49}, {-95, -82, -50}}[winner];
                for (int i = 0; i < 3; i++) {
                    int pos = sequence.charAt(i) - '0';
                    test.hear(devices[pos], strength[pos], paths[pos]);
                }
                SystemClock.advance(179);
                for (BluetoothDevice device : devices) assert device.link == null;
                SystemClock.advance(1);
                test.register(devices[winner], 0);
                assert test.scanner.starts.size() == 1;
                test.phone.close();
            }
        }
        PhonePathTest direct = new PhonePathTest(true);
        direct.hear(direct.a, -51, ROOT);
        direct.register(direct.a, 0);
        direct.phone.close();
    }

    private void failure() throws Exception {
        hear(b, -49, FAR);
        hear(a, -47, MID);
        hear(c, -79, ROOT);
        SystemClock.advance(180);
        register(a, 6);
        BluetoothGatt old = link;
        SystemClock.advance(250);
        register(b, 0);
        phone.onConnectionStateChange(old, 0, 0);
        assert scanner.starts.size() == 1 && !link.closed;
        SystemClock.advance(6100);
        phone.onConnectionStateChange(link, 0, 0);
        SystemClock.advance(1600);
        assert c.link == null && scanner.active != null;
        hear(b, -35, MID); // this attempt failed before a receipt
        hear(c, -79, ROOT);
        SystemClock.advance(180);
        register(c, 0);
    }

    private void legacy() throws Exception {
        hear(a, -36, ECHO);
        hear(b, -41, FAR);
        hear(b, -35, ROOT, MID);
        SystemClock.advance(400);
        assert a.link == null && b.link == null && scanner.active != null;
        hear(c, -47);
        SystemClock.advance(180);
        register(c, 0);
        phone.close();
        PhonePathTest mixed = new PhonePathTest(true);
        mixed.hear(mixed.a, -20);
        mixed.hear(mixed.b, -82, MID);
        SystemClock.advance(180);
        mixed.register(mixed.b, 0);
        mixed.phone.close();
    }

    private void silence(boolean late) throws Exception {
        hear(a, -42, ROOT);
        register(a, 0);
        send();
        for (int i = 0; i < 15; i++) {
            notifyPhone(REPLY);
            phone.confirmed(0, REPLY);
            SystemClock.advance(1500);
            send();
            assert scanner.starts.size() == 1;
        }
        for (int i = 0; i < 7; i++) {
            notifyPhone(REQUEST); // no positive verdict for this notification
            phone.confirmed(0, REPLY);
            SystemClock.advance(1500);
            send();
        }
        assert scanner.starts.size() == 2 && !link.closed;
        hear(a, -50, ROOT);
        hear(b, -48, FAR);
        hear(c, -50, MID);
        SystemClock.advance(180);
        assert scanner.active == null && !link.closed && c.link == null;
        if (late) {
            notifyPhone(REPLY);
            phone.confirmed(0, notification);
            SystemClock.advance(1500);
            send();
            assert !link.closed && c.link == null;
        } else {
            SystemClock.advance(1500);
            phone.send(0, 0, REQUEST);
            assert link.closed && b.link == null;
            register(c, 0);
            send();
            notifyPhone(REPLY);
            phone.confirmed(0, notification);
        }
        SystemClock.advance(60000);
        assert scanner.starts.size() == 2; // no traffic, no probe
    }

    private void airplane() throws Exception {
        assert scanner.active == null && statuses.contains("disabled");
        SystemClock.advance(3200);
        adapter.enabled = true;
        SystemClock.advance(1500);
        ScanCallback stale = scanner.active;
        assert stale != null;
        hear(a, -44, ROOT);
        register(a, 0);
        adapter.enabled = false;
        phone.onConnectionStateChange(link, 0, 0);
        SystemClock.advance(1800);
        assert scanner.active == null && "disabled".equals(statuses.get(statuses.size()-1));
        adapter.enabled = true;
        SystemClock.advance(7000);
        stale.onScanResult(1, new ScanResult(b));
        assert b.link == null;
        hear(c, -70, MID);
        SystemClock.advance(180);
        register(c, 0);
        send();
    }

    public static void main(String[] args) throws Exception {
        Build.VERSION.SDK_INT = Integer.parseInt(args[0]);
        if ("order".equals(args[1])) { order(); return; }
        PhonePathTest t = new PhonePathTest(!"airplane".equals(args[1]));
        switch (args[1]) {
            case "failure": t.failure(); break;
            case "legacy": t.legacy(); break;
            case "silence": t.silence(false); break;
            case "steady": t.silence(true); break;
            case "airplane": t.airplane(); break;
            default: throw new AssertionError(args[1]);
        }
        t.phone.close();
    }
}
