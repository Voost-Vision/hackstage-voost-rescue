package ro.voost.mesh;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattServer;
import android.bluetooth.BluetoothProfile;
import android.content.Context;
import android.os.Handler;
import java.util.Arrays;
import java.util.UUID;

// Exercise Events directly, independently of the service's UI and log.
public final class ContactProbe implements BleRelay.Events {
    private static final UUID SERVICE = UUID.fromString("63c31e00-0b15-4f20-99e9-2b473c4e6300");
    private static final byte[] DESK = {(byte) 0xf0, Frame.DESK};
    private final BluetoothDevice desk = new BluetoothDevice(), phone = new BluetoothDevice();
    private BluetoothGattServer server;
    private int id, mask, contacts, frames;

    @Override public void status(int connected, String state) { mask = connected; }

    @Override public void deskContact() {
        assert (mask & (1 << Frame.DESK)) != 0;
        assert server.lastId == id && server.responseOk && server.lastStatus == 0;
        contacts++;
    }

    @Override public void incoming(int port, Frame frame) { frames++; }

    private void subscribe(BluetoothDevice device) {
        server.clients.add(device);
        server.callback.onConnectionStateChange(device, 0, BluetoothProfile.STATE_CONNECTED);
        server.callback.onDescriptorWriteRequest(device, ++id, server.service.output.cccd, false, true, 0,
                BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
        Handler.advance(0);
        assert server.lastStatus == 0;
    }

    private void write(BluetoothDevice device, byte[] value, boolean valid) {
        server.callback.onCharacteristicWriteRequest(device, ++id, server.service.input, false, true, 0, value);
        Handler.advance(0);
        assert server.lastId == id && (server.lastStatus == 0) == valid;
    }

    private void exercise(boolean local) {
        Context context = new Context();
        byte[] path = local ? new byte[]{0x72, 0, 0, 0, 1} : null;
        try (BleRelay relay = new BleRelay(context, this, SERVICE, path, local)) {
            relay.start();
            Handler.advance(0);
            server = context.manager.server;
            server.callback.onServiceAdded(0, server.service);
            Handler.advance(0);
            context.manager.getAdapter().getBluetoothLeAdvertiser().callback.onStartSuccess(null);
            Handler.advance(0);
            subscribe(desk);
            subscribe(phone);
            write(phone, new byte[]{(byte) 0xf0, 0}, true);
            assert contacts == 0;
            write(desk, DESK, true);
            assert contacts == (local ? 1 : 0);
            if (local) {
                server.clients.remove(desk);
                Handler.advance(10000);
                assert mask == 5 && !server.closed;
                server.clients.add(desk);
            }
            write(desk, new byte[]{0}, false);
            write(desk, DESK, true);
            assert contacts == (local ? 2 : 0);
            byte[] part = new byte[18];
            Arrays.fill(part, 2, 18, (byte)'A');
            for (BluetoothDevice device : new BluetoothDevice[]{phone, desk}) {
                for (int i = 0; i < 4; i++) {
                    part[1] = (byte)i;
                    part[16] = part[17] = (byte)(i == 3 ? '=' : 'A');
                    write(device, part, true);
                    assert contacts == (local ? (device == desk ? 3 + i : 2) : 0);
                }
            }
            assert frames == 2;
            server.responseOk = false;
            write(desk, DESK, true);
            assert contacts == (local ? 6 : 0) && mask == 1;
            if (local) {
                server.responseOk = true;
                server.clients.add(desk); // New connection, no CONNECTED callback.
                write(desk, DESK, false);
                server.callback.onDescriptorWriteRequest(desk, ++id, server.service.output.cccd, false, true, 1,
                        BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
                Handler.advance(0);
                assert server.lastId == id && server.lastStatus != 0;
                server.callback.onDescriptorWriteRequest(desk, ++id, server.service.output.cccd, false, false, 0,
                        BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
                Handler.advance(0);
                write(desk, DESK, false);
                server.callback.onDescriptorWriteRequest(desk, ++id, server.service.output.cccd, false, true, 0,
                        BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
                Handler.advance(0);
                assert server.lastId == id && server.lastStatus == 0 && contacts == 6 && mask == 1;
                write(desk, DESK, true);
                assert contacts == 7 && mask == 5;
            }
        }
        Handler.advance(0);
        assert server.closed;
    }

    public static void main(String[] args) {
        new ContactProbe().exercise(true);
        new ContactProbe().exercise(false);
        System.out.println("OK · contact DESK local, reînregistrare, fragmente, refuz și răspuns nelivrat");
    }
}
