package ro.voost.mesh;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

// Local, synchronous GATT callbacks. A connection is identified by its central.
public final class ChainProbe {
    private static void check(boolean ok, String detail) {
        if (!ok) throw new AssertionError(detail);
    }

    private static void intact(Frame before, Frame after) {
        check(after != null && before.slot == after.slot && before.packet.equals(after.packet),
                "Cadru pierdut sau modificat");
    }

    private static final class Tablet {
        final BleRelayProtocol<CentralChannel> server = new BleRelayProtocol<>();
        final CentralChannel[] clients;

        Tablet(boolean combined) throws IOException {
            clients = new CentralChannel[combined ? 1 : 3];
            connect();
        }

        void connect() throws IOException {
            check(server.mask() == 0, "Legătura era deja activă");
            for (int i = 0; i < clients.length; i++) {
                CentralChannel client = clients.length == 1
                        ? new CentralChannel(Frame.COMBINED) : new CentralChannel(i);
                clients[i] = client;
                server.connect(client);
                check(server.subscribe(client, true), "Abonare respinsă");
                check(server.write(client, client.registration()) == null, "Cadru la înregistrare");
                check(client.written() == null && client.ready(), "Client indisponibil");
            }
            check(server.mask() == 7, "Lipsesc porturi");
        }

        void disconnect() {
            check(server.mask() == 7, "Legătura era deja oprită");
            for (CentralChannel client : clients) server.disconnect(client);
            check(server.mask() == 0, "Au rămas porturi înregistrate");
        }

        CentralChannel client(int port) {
            return clients[clients.length == 1 ? 0 : port];
        }

        Frame write(CentralChannel sender, int port, Frame frame) throws IOException {
            byte[] part = sender.offer(port, frame.slot, frame.packet);
            Frame received = null;
            for (int i = 0; i < 4; i++) {
                check(received == null && part != null && part[1] == i, "Secvență de scriere");
                received = server.write(sender, part);
                part = sender.written();
            }
            check(part == null, "Scriere suplimentară");
            intact(frame, received);
            return received;
        }

        Frame notifyClient(int destination, Frame frame, boolean omitSecond) {
            check(server.offer(destination, frame), "Destinație indisponibilă");
            Frame received = null;
            for (int i = 0; i < 4; i++) {
                BleRelayProtocol.Notification<CentralChannel> note = server.next();
                check(received == null && note != null && note.value[1] == i, "Secvență de notificare");
                check(note.device == client(destination), "Alt client a primit notificarea");
                // Simulate local success even when the recipient misses a fragment.
                if (!omitSecond || i != 1) received = note.device.notification(note.value);
                check(server.sent(note.device, true), "Finalizare refuzată");
            }
            check(server.next() == null, "Notificare suplimentară");
            if (omitSecond) check(received == null, "Cadru incomplet livrat");
            else intact(frame, received);
            return received;
        }
    }

    private final Tablet[] tablets;

    private ChainProbe(int count, boolean combinedEntry) throws IOException {
        tablets = new Tablet[count];
        for (int i = 0; i < count; i++) tablets[i] = new Tablet(i > 0 || combinedEntry);
    }

    private String route(int port, Frame frame, int omitAt) throws IOException {
        StringBuilder trace = new StringBuilder();
        for (int i = 0; i < tablets.length; i++) {
            Tablet tablet = tablets[i];
            if (tablet.server.mask() == 0) return trace.append('X').append(i + 1).toString();
            CentralChannel sender = tablet.client(port);
            frame = tablet.write(sender, port, frame);
            int source = tablet.server.sendingPort(sender);
            check(source == port, "Port sursă schimbat");
            port = source;
            trace.append('W').append(i + 1);
        }

        port = frame.destination(port);
        for (int i = tablets.length - 1; i >= 0; i--) {
            Tablet tablet = tablets[i];
            frame = tablet.notifyClient(port, frame, omitAt == i + 1);
            if (frame == null) return trace.append('M').append(i + 1).toString();
            int destination = tablet.client(port).receivingPort();
            check(destination == port, "Port destinație schimbat");
            port = destination;
            trace.append('N').append(i + 1);
        }
        return trace + " " + port + " " + frame.slot + " " + frame.packet;
    }

    // Keep all connections alive between commands, including across retries.
    public static void main(String[] args) throws IOException {
        ChainProbe chain = new ChainProbe(Integer.parseInt(args[0]), args[1].equals("combined"));
        BufferedReader input = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.US_ASCII));
        String line;
        while ((line = input.readLine()) != null) {
            String[] fields = line.split(" ");
            if (fields[0].equals("down") || fields[0].equals("up")) {
                Tablet tablet = chain.tablets[Integer.parseInt(fields[1]) - 1];
                if (fields[0].equals("down")) tablet.disconnect();
                else tablet.connect();
                System.out.println("ok");
            } else {
                Frame frame = Frame.data(Integer.parseInt(fields[1]), fields[2]);
                System.out.println(chain.route(Integer.parseInt(fields[0]), frame, Integer.parseInt(fields[3])));
            }
        }
    }
}
