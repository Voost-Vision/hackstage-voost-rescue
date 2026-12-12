package ro.voost.mesh;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattServer;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.content.Context;
import android.os.Handler;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.UUID;

// One peripheral per scenario. Drive the real BleRelay through GATT callbacks.
public final class ServerProbe implements BleRelay.Events, AutoCloseable {
    private static final UUID SERVICE = UUID.fromString("63c31e00-0b15-4f20-99e9-2b473c4e6300");
    private static final byte[] PATH = {1, (byte) 0x80, 0, 0, 2, 0, 0, 0, 3, (byte) 0xff, 0, 4, 0};
    private static final String PACKET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789==";
    private final Context context = new Context();
    private final BluetoothLeAdvertiser radio = context.manager.getAdapter().getBluetoothLeAdvertiser();
    private final BleRelay relay;
    private BluetoothGattServer gatt;
    private int id, mask = -1, source;
    private Frame received;
    private int releases;

    @Override public void released(int slot) { releases += slot == 0 ? 1 : 100; }

    private ServerProbe(int size) { this(size, false); }

    private ServerProbe(int size, boolean deskHere) {
        if (deskHere) PATH[0] = 0x72;
        byte[] path = Arrays.copyOf(PATH, size);
        relay = size == 0 ? new BleRelay(context, this, SERVICE)
                : new BleRelay(context, this, SERVICE, path, deskHere);
        Arrays.fill(path, (byte) 0); // Model a host reusing its own buffer.
        relay.start();
        addService();
    }

    private void addService() {
        Handler.advance(0);
        gatt = context.manager.server;
        assert SERVICE.equals(gatt.service.getUuid());
        gatt.callback.onServiceAdded(0, gatt.service);
        Handler.advance(0);
        assert radio.main.uuids.equals(Collections.singletonList(SERVICE));
    }

    private void ready() {
        radio.callback.onStartSuccess(null);
        Handler.advance(0);
        assert mask == 0;
    }

    @Override public void close() {
        relay.close();
        Handler.advance(0);
        assert gatt.closed && radio.callback == null;
    }

    @Override public void status(int connected, String value) { mask = connected; }

    @Override public void incoming(int port, Frame frame) {
        assert received == null;
        source = port;
        received = frame;
    }

    private static byte[] register(int role, int size) {
        byte[] bytes = new byte[size + 2];
        bytes[0] = (byte) 0xf0;
        bytes[1] = (byte) role;
        System.arraycopy(PATH, 0, bytes, 2, size);
        return bytes;
    }

    private static byte[] fragment(int header, int index) {
        byte[] result = new byte[18];
        result[0] = (byte) header;
        result[1] = (byte) index;
        System.arraycopy(PACKET.getBytes(StandardCharsets.US_ASCII), index * 16, result, 2, 16);
        return result;
    }

    private final class Client {
        final BluetoothDevice device = new BluetoothDevice();
        CentralChannel channel;

        Client() { connect(); }

        void connect() {
            gatt.clients.add(device);
            gatt.callback.onConnectionStateChange(device, 0, BluetoothProfile.STATE_CONNECTED);
            Handler.advance(0);
        }

        void disconnect() {
            gatt.clients.remove(device);
            gatt.callback.onConnectionStateChange(device, 0, BluetoothProfile.STATE_DISCONNECTED);
            Handler.advance(0);
        }

        void subscribe(boolean enabled) {
            gatt.callback.onDescriptorWriteRequest(device, ++id, gatt.service.output.cccd, false, true, 0,
                    enabled ? BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
                            : BluetoothGattDescriptor.DISABLE_NOTIFICATION_VALUE);
            Handler.advance(0);
            assert gatt.lastId == id && gatt.lastStatus == 0;
        }

        void write(byte[] value, boolean accepted) {
            gatt.callback.onCharacteristicWriteRequest(device, ++id, gatt.service.input, false, true, 0, value);
            if (value != null) Arrays.fill(value, (byte) 0);
            Handler.advance(0);
            assert gatt.lastId == id && gatt.lastStatus == (accepted ? 0 : BluetoothGatt.GATT_REQUEST_NOT_SUPPORTED);
        }

        Client join(int role, int size) {
            subscribe(true);
            channel = new CentralChannel(role);
            write(size == 0 ? channel.registration() : register(role, size), true);
            channel.written();
            return this;
        }

        Frame send(int port, int slot, String packet) {
            byte[] part = channel.offer(port, slot, packet);
            for (int i = 0; i < 4; i++) {
                assert part != null && received == null;
                write(part, true);
                part = channel.written();
            }
            assert part == null && source == port && received.slot == slot && packet.equals(received.packet);
            Frame frame = received;
            received = null;
            return frame;
        }

        Frame drain(int port, Frame frame) {
            Frame delivered = null;
            Handler.advance(0);
            for (int i = 0; i < 4; i++) {
                assert gatt.pending == device && gatt.part[1] == i && delivered == null;
                delivered = channel.notification(gatt.part);
                complete();
            }
            assert channel.receivingPort() == port && delivered.slot == frame.slot && delivered.packet.equals(frame.packet);
            return delivered;
        }

        Frame echo(int port, int slot, String packet) throws IOException {
            Frame frame = send(port, slot, packet);
            int destination = frame.destination(port);
            assert relay.send(destination, frame);
            Frame result = drain(destination, frame);
            assert gatt.pending == null; // No second copy on another branch.
            return result;
        }
    }

    private void complete() {
        BluetoothDevice target = gatt.pending;
        gatt.pending = null;
        gatt.callback.onNotificationSent(target, 0);
        Handler.advance(0);
    }

    private static void advertisements() throws IOException {
        for (int invalid : new int[]{0, 1, 4, 6, 8, 10, 12, 14, 16}) {
            try {
                new BleRelay(new Context(), null, SERVICE, new byte[invalid]);
                throw new AssertionError("Invalid path length accepted");
            } catch (IllegalArgumentException expected) {}
        }
        try (ServerProbe fixed = new ServerProbe(0)) {
            assert fixed.radio.scan == null;
            fixed.ready();
            Client client = fixed.new Client();
            client.subscribe(true);
            client.write(register(4, 5), false);
            client.join(4, 0);
            Client other = fixed.new Client();
            other.subscribe(true);
            other.write(register(4, 0), false);
            client.echo(0, 0, PACKET);
        }
        String[] uuids = {"56524d01-8000-0002-0000-000000000000", "56524d01-8000-0002-0000-000300000000",
                "56524d01-8000-0002-0000-0003ff000400"};
        for (int size : new int[]{5, 9, 13}) {
            try (ServerProbe p = new ServerProbe(size)) {
                UUID route = UUID.fromString(uuids[(size - 5) / 4]);
                assert p.radio.scan.uuids.equals(Collections.singletonList(route));
                Client child = p.new Client();
                child.subscribe(true);
                child.write(register(4, size), false); // Advertising not ready.
                p.ready();
                child.subscribe(false);
                child.write(register(4, size), false);
                child.subscribe(true);
                child.write(register(2, size), false);
                child.write(register(4, size - 1), false);
                child.write(Arrays.copyOf(register(4, size), size + 3), false);
                for (int i = 2; i < 2 + size; i++) {
                    byte[] stale = register(4, size);
                    stale[i] ^= 1;
                    child.write(stale, false);
                }
                child.write(register(4, 0), false);
                child.write(fragment(0, 0), false);
                assert p.mask == 0;
                child.write(register(4, size), size < 13);
                child.write(register(4, size), size < 13);
                assert p.mask == (size < 13 ? 7 : 0);
                Client phone = p.new Client().join(4, 0);
                phone.write(register(4, size), false);
                phone.echo(1, 1, PACKET);
                phone.echo(Frame.DESK, 1, PACKET);
            }
        }
    }

    private void branches() throws IOException {
        ready();
        Client idle = new Client().join(4, 5);
        Client left = new Client().join(4, 5);
        Client right = new Client().join(4, 0);
        Frame a = Frame.data(0, PACKET), b = Frame.data(1, PACKET);
        assert !relay.send(0, a) && !relay.send(Frame.DESK, b);
        left.write(fragment(2, 0), false); // A desk response cannot claim A.
        left.write(fragment(4, 0), false);
        for (int i = 0; i < 3; i++) left.write(fragment(0, i), true);
        byte[] bad = fragment(0, 3);
        bad[17] = '!';
        left.write(bad, false);
        assert !relay.send(0, a);
        left.write(fragment(0, 0), true);
        right.echo(0, 0, PACKET);
        left.write(fragment(0, 1), false);
        left.write(fragment(0, 0), false);
        left.write(fragment(2, 0), false);
        left.echo(1, 1, PACKET);
        right.echo(Frame.DESK, 0, PACKET);
        left.echo(Frame.DESK, 1, PACKET);
        assert !relay.send(1, a) && !relay.send(3, a) && !relay.send(2, Frame.PING);
        for (int i = 0; i < 8; i++) assert relay.send(0, a);
        assert !relay.send(0, a) && !relay.send(Frame.DESK, a);
        assert relay.send(1, b);
        Handler.advance(0);
        assert gatt.pending == right.device;
        idle.disconnect();
        right.disconnect();
        assert mask == 7 && !relay.send(0, a);
        right.connect();
        right.join(4, 0);
        assert !relay.send(0, a);
        right.send(0, 0, PACKET);
        assert relay.send(0, a);
        complete(); // Old connection's completion must not consume the new index 0.
        left.drain(1, b);
        right.drain(0, a);
        assert gatt.pending == null;
        right.subscribe(false);
        assert !relay.send(0, a);
        left.echo(0, 0, PACKET);
        left.echo(1, 1, PACKET);
        left.disconnect();
        assert mask == 0 && !relay.send(0, a) && !relay.send(1, b);
    }

    private void separate() throws IOException {
        ready();
        Client a = new Client().join(0, 0);
        Client desk = new Client().join(Frame.DESK, 0);
        Client branch = new Client().join(4, 9);
        a.write(fragment(1, 0), false);
        Frame request = a.send(0, 0, PACKET);
        branch.write(fragment(0, 0), false);
        branch.write(fragment(2, 0), false);
        branch.echo(1, 1, PACKET);
        desk.write(fragment(1, 0), false);
        assert relay.send(Frame.DESK, request);
        desk.drain(Frame.DESK, request);
        Frame reply = desk.send(Frame.DESK, 0, PACKET);
        assert relay.send(0, reply);
        a.drain(0, reply);
        desk.write(fragment(0, 0), true);
        assert relay.send(Frame.DESK, request) && relay.send(Frame.DESK, request);
        Handler.advance(0);
        a.disconnect();
        complete();
        assert gatt.pending == null;
        a.connect();
        a.join(0, 0).send(0, 0, PACKET);
        desk.write(fragment(0, 1), false);
        branch.disconnect();
        assert mask == 5;
    }

    private void siblings() throws IOException {
        ready();
        Client first = new Client().join(4, 9);
        Client second = new Client().join(4, 9);
        Client idle = new Client().join(4, 0);
        for (int i = 0; i < 3; i++) {
            first.write(fragment(1, i), true);
            second.write(fragment(0, i), true);
        }
        assert !relay.send(1, Frame.data(1, PACKET));
        second.write(fragment(0, 3), true);
        assert received.slot == 0 && source == 0;
        received = null;
        first.write(fragment(1, 3), true);
        assert received.slot == 1 && source == 1;
        received = null;
        idle.write(fragment(0, 0), false);
        idle.write(fragment(1, 0), false);
        first.write(register(4, 9), true);
        first.write(register(4, 0), false);
        Frame a = Frame.data(0, "X" + PACKET.substring(1));
        Frame b = Frame.data(1, "Y" + PACKET.substring(1));
        for (int i = 0; i < 8; i++) assert relay.send(1, b) && relay.send(0, a);
        assert !relay.send(1, b) && !relay.send(0, a);
        for (int i = 0; i < 8; i++) {
            first.drain(1, b);
            second.drain(0, a);
        }
        assert gatt.pending == null;
        first.disconnect();
        assert !relay.send(1, b) && relay.send(0, a);
        second.drain(0, a);
        idle.echo(1, 1, PACKET);
    }

    private void move() throws IOException {
        ready();
        Client left = new Client().join(4, 9);
        Client right = new Client().join(4, 9);
        Client phone = new Client().join(4, 0);
        Frame a = left.send(0, 0, PACKET);
        Frame b = left.send(1, 1, PACKET);
        assert relay.send(0, a) && relay.send(1, b);
        Handler.advance(0);
        assert gatt.pending == left.device;
        phone.write(new byte[]{(byte) 0xf1, 0}, false);
        left.write(new byte[]{(byte) 0xf1, 2}, false);
        right.write(new byte[]{(byte) 0xf1, 0}, true);
        right.write(fragment(0, 0), false);
        assert releases == 0;
        left.write(new byte[]{(byte) 0xf1, 0}, true);
        left.write(new byte[]{(byte) 0xf1, 0}, true);
        assert releases == 1 && mask == 7 && !relay.send(0, a);
        Frame moved = right.send(0, 0, PACKET);
        left.write(new byte[]{(byte) 0xf1, 0}, true);
        assert releases == 1 && relay.send(0, moved);
        complete();
        left.drain(1, b);
        right.drain(0, moved);
        assert gatt.pending == null;
        right.write(new byte[]{(byte) 0xf1, 0}, true);
        assert releases == 2;
        String fresh = "Y" + PACKET.substring(1);
        phone.echo(0, 0, fresh);
        phone.disconnect();
        assert releases == 3 && !relay.send(0, moved);
        left.echo(1, 1, PACKET);
        left.subscribe(false);
        assert releases == 103;
        right.echo(1, 1, fresh);
        right.disconnect();
        assert releases == 203;
    }

    private int lostResponses;
    @Override public void trace(String event, String code, Frame frame) {
        if (event.equals("error") && code.equals("response_lost")) lostResponses++;
    }

    private void lostRequest() throws IOException {
        ready();
        Client client = new Client();
        for (int attempt = 0; attempt < 2; attempt++) {
            BluetoothGattServer old = gatt;
            if (attempt == 0) {
                gatt.lostRequest = true;
                gatt.callback.onDescriptorWriteRequest(client.device, ++id, gatt.service.output.cccd,
                        false, true, 0, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
            } else {
                client.join(4, 5);
                for (int i = 0; i < 3; i++) client.write(fragment(0, i), true);
                gatt.lostRequest = true;
                gatt.callback.onCharacteristicWriteRequest(client.device, ++id, gatt.service.input,
                        false, true, 0, fragment(0, 3));
            }
            Handler.advance(0);
            assert old.closed && mask == 0 && received == null && lostResponses == attempt + 1;
            assert !relay.send(0, Frame.data(0, PACKET));
            Handler.advance(2000);
            addService();
            ready();
            client.connect();
            old.callback.onConnectionStateChange(client.device, 0, BluetoothProfile.STATE_DISCONNECTED);
            Handler.advance(0);
        }
        client.join(4, 5);
        client.echo(0, 0, PACKET);
    }

    private void restart() throws IOException {
        ready();
        Client client = new Client().join(4, 5);
        for (int i = 0; i < 3; i++) client.write(fragment(0, i), true);
        gatt.responseOk = false;
        client.write(fragment(0, 3), true);
        assert gatt.cancelled == client.device && mask == 0 && received == null;
        assert !relay.send(0, Frame.data(0, PACKET));
        gatt.responseOk = true;
        client.connect();
        client.join(4, 5);
        assert relay.send(0, client.send(0, 0, PACKET));
        BluetoothGattServer old = gatt;
        Handler.advance(7000); // No completion for 5 s, then retry after 2 s.
        assert old.closed && mask == 0;
        addService();
        ready();
        client.connect();
        client.join(4, 5);
        assert !relay.send(0, Frame.data(0, PACKET));
        Frame frame = client.send(0, 0, PACKET);
        assert relay.send(0, frame);
        Handler.advance(0);
        old.callback.onConnectionStateChange(client.device, 0, BluetoothProfile.STATE_DISCONNECTED);
        old.callback.onNotificationSent(client.device, 0);
        client.drain(0, frame);
    }

    // Keep both links alive while the JS endpoints authenticate requests and
    // replies. On reconnect exchange branches as well as registration order.
    private void exercise(boolean keepLinks) throws IOException {
        ready();
        Client phone = new Client().join(4, keepLinks ? 9 : 0), child = new Client().join(4, 9);
        Client[] at = {phone, child};
        BufferedReader input = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.US_ASCII));
        String line;
        while ((line = input.readLine()) != null) {
            if (line.equals("down")) {
                if (keepLinks) {
                    phone.write(new byte[]{(byte) 0xf1, 0}, true);
                    child.write(new byte[]{(byte) 0xf1, 1}, true);
                    assert mask == 7 && releases == 101;
                } else {
                    phone.disconnect();
                    child.disconnect();
                    assert mask == 0;
                }
                System.out.println("ok");
            } else if (line.equals("up")) {
                if (!keepLinks) {
                    child.connect();
                    child.join(4, 9);
                    phone.connect();
                    phone.join(4, 0);
                }
                at = new Client[]{child, phone};
                System.out.println("ok");
            } else {
                String[] args = line.split(" ");
                int port = Integer.parseInt(args[0]), slot = Integer.parseInt(args[1]);
                System.out.println(at[slot].echo(port, slot, args[2]).packet);
            }
        }
    }

    private void bluetoothDesk() throws IOException {
        ready();
        Client via = new Client().join(Frame.COMBINED, 5);
        assert mask == 3;
        Frame first = via.send(0, 0, PACKET);
        assert !relay.send(Frame.DESK, first);
        Client direct = new Client().join(1, 0);
        Client desk = new Client().join(Frame.DESK, 0);
        assert mask == 7;
        Client[] at = {via, direct};
        BufferedReader input = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.US_ASCII));
        String line;
        while ((line = input.readLine()) != null) {
            if (line.equals("down")) {
                desk.disconnect();
                assert mask == 3 && !relay.send(Frame.DESK, first);
                System.out.println("ok");
            } else if (line.equals("up")) {
                desk.connect();
                desk.join(Frame.DESK, 0);
                assert mask == 7;
                System.out.println("ok");
            } else {
                String[] parts = line.split(" ");
                int port = Integer.parseInt(parts[0]), slot = Integer.parseInt(parts[1]);
                boolean reply = port == Frame.DESK;
                Frame frame = (reply ? desk : at[slot]).send(port, slot, parts[2]);
                int dest = frame.destination(port);
                assert relay.send(dest, frame);
                Frame delivered = (reply ? at[slot] : desk).drain(dest, frame);
                assert gatt.pending == null;
                System.out.println(delivered.packet);
            }
        }
    }

    public static void main(String[] args) throws IOException {
        if (!ServerProbe.class.desiredAssertionStatus()) throw new AssertionError("Run with -ea");
        if (args[0].equals("mac")) {
            try (ServerProbe p = new ServerProbe(5, true)) { p.bluetoothDesk(); }
            return;
        }
        if (args[0].equals("advertisements")) {
            advertisements();
            return;
        }
        try (ServerProbe probe = new ServerProbe(args[0].equals("branches") || args[0].equals("restart") || args[0].equals("lost") ? 5 : 9)) {
            switch (args[0]) {
                case "branches": probe.branches(); break;
                case "separate": probe.separate(); break;
                case "siblings": probe.siblings(); break;
                case "restart": probe.restart(); break;
                case "lost": probe.lostRequest(); break;
                case "exercise": probe.exercise(false); break;
                case "roam": probe.exercise(true); break;
                case "move": probe.move(); break;
                default: throw new AssertionError(args[0]);
            }
        }
    }
}
