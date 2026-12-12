package ro.voost.mesh;

import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.os.SystemClock;

import java.io.BufferedOutputStream;
import java.io.Closeable;
import java.io.DataInputStream;
import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;

// A foreground session. Only the volunteer opens listeners. Endpoints dial the
// paired relay, even if they happen to be within radio range of each other.
final class Radio implements Closeable {
    interface Events {
        void status(int mask, int forwarded, String status);
        void packet(int port, int slot, String packet);
    }

    private static final UUID[] PORTS = {
        UUID.fromString("bc1081a2-7244-47b6-a525-56e26ef56f12"),
        UUID.fromString("2d9bf20c-4c0d-46a9-9040-4277a00de5f4"),
        UUID.fromString("d64ba2e7-5e28-4bf9-9845-7db52370ae49")
    };
    private final BluetoothAdapter adapter;
    private final int role;
    private final Events events;
    private final Port[] ports = new Port[3];
    private volatile boolean closed;
    private int mask;
    private int forwarded;

    Radio(BluetoothAdapter adapter, int role, Events events) {
        this.adapter = adapter;
        this.role = role;
        this.events = events;
        for (int i = 0; i < ports.length; i++) {
            if (role == Frame.RELAY || role == Frame.COMBINED || role == i) ports[i] = new Port(i);
        }
    }

    void start() {
        for (Port port : ports) {
            if (port == null) continue;
            new Thread(port::connectLoop, "mesh-connect-" + port.index).start();
            new Thread(port::watch, "mesh-watch-" + port.index).start();
        }
    }

    void send(int from, int slot, String packet) {
        if (closed || role == Frame.RELAY || from < 0 || from > Frame.DESK || ports[from] == null) return;
        try {
            Frame frame = Frame.data(slot, packet);
            frame.destination(from);
            ports[from].offer(frame);
        } catch (IOException ignored) {
            // Drop malformed application output without forwarding it.
        }
    }

    private synchronized void update(int index, boolean up, String status) {
        if (up) mask |= 1 << index;
        else mask &= ~(1 << index);
        if (!closed) events.status(mask, forwarded, status);
    }

    private synchronized void forwarded() {
        if (!closed) events.status(mask, ++forwarded, "ready");
    }

    @Override public void close() {
        closed = true;
        for (Port port : ports) if (port != null) port.disconnect();
    }

    private static void release(Closeable resource) {
        if (resource == null) return;
        try { resource.close(); } catch (IOException | SecurityException ignored) {}
    }

    private BluetoothDevice relay() {
        BluetoothDevice result = null;
        for (BluetoothDevice peer : adapter.getBondedDevices()) {
            if ("V2".equalsIgnoreCase(peer.getName()) || "Voost".equalsIgnoreCase(peer.getName()) || (android.os.Build.VERSION.SDK_INT >= 31 && "Voost".equalsIgnoreCase(peer.getAlias()))) {
                if (result != null) return null;
                result = peer;
            }
        }
        return result;
    }

    private final class Port {
        final int index;
        volatile BluetoothServerSocket listener;
        volatile BluetoothSocket socket;
        volatile long lastRead;
        volatile ArrayBlockingQueue<Frame> queue;

        Port(int index) { this.index = index; }

        void disconnect() {
            release(listener);
            release(socket);
        }

        void offer(Frame frame) {
            ArrayBlockingQueue<Frame> current = queue;
            // Each active phone retries. Never carry a queue into a new connection.
            if (current != null) current.offer(frame);
        }

        void watch() {
            while (!closed) {
                BluetoothSocket active = socket;
                if (active != null && SystemClock.elapsedRealtime() - lastRead > 15000) release(active);
                SystemClock.sleep(1000);
            }
        }

        void connectLoop() {
            while (!closed) {
                String status = "retry";
                try {
                    if (adapter == null || !adapter.isEnabled()) {
                        status = "disabled";
                    } else if (role == Frame.RELAY) {
                        listener = adapter.listenUsingRfcommWithServiceRecord("Voost " + index, PORTS[index]);
                        if (closed) return;
                        update(index, false, "listen");
                        BluetoothSocket accepted = listener.accept();
                        lastRead = SystemClock.elapsedRealtime();
                        socket = accepted;
                        release(listener);
                        listener = null;
                        if (!closed && socket.getRemoteDevice().getBondState() == BluetoothDevice.BOND_BONDED) {
                            exchange(socket);
                        }
                    } else {
                        BluetoothDevice target = relay();
                        if (target == null) {
                            status = "pair";
                        } else {
                            update(index, false, "dial");
                            lastRead = SystemClock.elapsedRealtime();
                            socket = target.createRfcommSocketToServiceRecord(PORTS[index]);
                            if (closed) return;
                            socket.connect();
                            if (!closed) exchange(socket);
                        }
                    }
                } catch (IOException ignored) {
                    status = "retry";
                } catch (SecurityException denied) {
                    status = "permission";
                } finally {
                    queue = null;
                    disconnect();
                    listener = null;
                    socket = null;
                    update(index, false, status);
                }
                SystemClock.sleep(1200);
            }
        }

        void exchange(BluetoothSocket active) throws IOException {
            DataInputStream input = new DataInputStream(active.getInputStream());
            ArrayBlockingQueue<Frame> outgoing = new ArrayBlockingQueue<>(8);
            queue = outgoing;
            lastRead = SystemClock.elapsedRealtime();
            update(index, true, "ready");
            new Thread(() -> write(active, outgoing), "mesh-send-" + index).start();
            while (!closed) {
                Frame frame = Frame.read(input);
                lastRead = SystemClock.elapsedRealtime();
                if (frame == Frame.PING || closed) continue;
                int destination = frame.destination(index);
                if (role == Frame.RELAY) ports[destination].offer(frame);
                else events.packet(index, frame.slot, frame.packet);
            }
        }

        void write(BluetoothSocket active, ArrayBlockingQueue<Frame> outgoing) {
            try {
                BufferedOutputStream output = new BufferedOutputStream(active.getOutputStream());
                while (!closed && queue == outgoing) {
                    Frame next = outgoing.poll(3, TimeUnit.SECONDS);
                    if (closed || queue != outgoing) break;
                    (next == null ? Frame.PING : next).write(output);
                    if (role == Frame.RELAY && next != null) forwarded();
                }
            } catch (IOException | InterruptedException ignored) {
                // Closing the socket unblocks the reader and restarts the port.
            } finally {
                release(active);
            }
        }
    }
}
