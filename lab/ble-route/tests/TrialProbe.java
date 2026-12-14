package ro.voost.lab.route;

import android.os.Build;
import java.util.ArrayDeque;
import java.util.Base64;
import ro.voost.lab.route.RouteTest.Priority;

// Additional integration when the sibling terminal is in this checkout.
// Send both alerts before draining notifications, just like Trial.start().
public final class TrialProbe implements Trial.Wire {
    private final CentralChannel phone = new CentralChannel(4);
    private final Trial trial = new Trial(this, 30000);
    private byte[] next;
    private int ms = 1;

    @Override public void send(int port, int slot, byte[] packet) {
        byte[] first = phone.offer(port, slot, Base64.getEncoder().encodeToString(packet));
        if (first != null) {
            assert next == null;
            next = first;
        }
    }

    private void exchange(RouteTest[] path) {
        while (next != null) {
            ArrayDeque<Integer> pending = new ArrayDeque<>();
            while (next != null) {
                int header = next[0];
                pending.addLast(header);
                next = RouteTest.send(path, phone, header, next);
            }
            while (!pending.isEmpty()) {
                Frame f = RouteTest.drain(path, phone, pending.removeFirst());
                trial.receive(phone.receivingPort(), f.slot, Base64.getDecoder().decode(f.packet), ++ms);
            }
        }
    }

    private void run(boolean fixed, int selected, Priority priority, Priority reconnect) {
        String route = reconnect == null ? (fixed ? "123" : "312") : (fixed ? "12" : "21");
        RouteTest[] path = RouteTest.start(fixed, route, route.length(), priority);
        play(path, selected, () -> { if (reconnect != null) RouteTest.reconnect(path, reconnect); });
        RouteTest.cut(path);
    }

    String play(RouteTest[] path, int selected, Runnable afterReceipts) {
        phone.written();
        trial.start(ms);
        exchange(path);
        assert trial.both() && trial.cases() == 2 && !trial.complete();
        afterReceipts.run();
        trial.take(selected, ++ms);
        assert !trial.complete();
        exchange(path);
        assert trial.complete() && trial.cases() == 2 && trial.rejected == 0;
        assert trial.state(selected).equals("Alertă preluată");
        assert trial.state(1 - selected).equals("Alertă primită");
        return trial.summary();
    }

    public static void main(String[] args) {
        Build.VERSION.SDK_INT = Integer.parseInt(args[0]);
        for (boolean fixed : new boolean[]{true, false}) {
            for (int selected : new int[]{0, 1}) {
                for (Priority priority : Priority.values()) new TrialProbe().run(fixed, selected, priority, null);
                new TrialProbe().run(fixed, selected, Priority.NORMAL, Priority.NORMAL);
                new TrialProbe().run(fixed, selected, Priority.ACCEPT, Priority.REFUSE);
                new TrialProbe().run(fixed, selected, Priority.DENY, Priority.ACCEPT);
            }
        }
        System.out.println("OK · terminal ble-hop · API " + args[0]
                + " simulat · A+B, fix și automat, preluare A sau B, prioritate, refuz și reconectare");
    }
}
