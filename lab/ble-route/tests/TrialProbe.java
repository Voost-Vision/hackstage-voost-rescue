package ro.voost.lab.route;

import android.os.Build;
import java.util.ArrayDeque;
import java.util.Base64;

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

    private void run(boolean fixed, int selected) {
        RouteTest[] path = RouteTest.start(fixed, fixed ? "123" : "312", 3);
        phone.written();
        trial.start(ms);
        exchange(path);
        assert trial.both() && trial.cases() == 2 && !trial.complete();
        trial.take(selected, ++ms);
        assert !trial.complete();
        exchange(path);
        assert trial.complete() && trial.cases() == 2 && trial.rejected == 0;
        assert trial.state(selected).equals("Alertă preluată");
        assert trial.state(1 - selected).equals("Alertă primită");
        RouteTest.cut(path);
    }

    public static void main(String[] args) {
        Build.VERSION.SDK_INT = Integer.parseInt(args[0]);
        for (boolean fixed : new boolean[]{true, false})
            for (int selected : new int[]{0, 1}) new TrialProbe().run(fixed, selected);
        System.out.println("OK · terminal ble-hop · API " + args[0] + " simulat · A+B simultan, fix și automat, preluare A sau B");
    }
}
