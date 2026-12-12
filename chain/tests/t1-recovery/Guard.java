package ro.voost.mesh;

import android.bluetooth.BluetoothAdapter;
import android.os.Build;
import android.os.Handler;
import android.os.SystemClock;
import android.provider.Settings;

public final class Guard {
    private final ChainService service = new ChainService();
    private final BluetoothAdapter bt = service.bt.getAdapter();
    private final T1Recovery permit = new T1Recovery(service);
    private BleRelay.Events server;
    private String shown;

    private void start(int label, int route) {
        ChainService.listen((enabled, pos, size, origin, lower, upper, received, returned) -> {
            assert received == 0 && returned == 0;
            shown = upper;
        });
        assert ChainService.configureAuto(service, label, route, "");
        assert service.onStartCommand(null, 0, 1) == 1;
        if (route == ChainService.ROOT_BLE) {
            server = BleRelay.started.get(BleRelay.started.size() - 1);
            server.status(7, "ready");
            Handler.drain();
        }
    }

    private static void waitMs(long ms) { SystemClock.advance(ms); Handler.drain(); }
    private void check(long ms, boolean ok) {
        waitMs(ms);
        server.deskInspection(ok);
        Handler.drain();
    }
    private void receive(long ms, boolean registration) {
        waitMs(ms);
        server.deskTraffic();
        server.deskContact(registration);
        Handler.drain();
        assert shown.equals("ready") : shown;
    }
    private void restore(boolean slow) {
        assert bt.stops == 1 && bt.starts == 0;
        waitMs(500);
        assert bt.starts == 0;
        bt.state = BluetoothAdapter.STATE_OFF;
        waitMs(500);
        assert bt.starts == 1;
        if (slow) {
            waitMs(1000);
            assert bt.starts == 1;
            waitMs(2000);
            waitMs(3000);
            assert bt.starts == 3;
        }
        assert bt.state == BluetoothAdapter.STATE_TURNING_ON;
        bt.state = BluetoothAdapter.STATE_ON;
        waitMs(500);
        waitMs(40000);
        assert bt.stops == 1;
    }

    private void run(String mode) {
        if (mode.startsWith("discovery")) {
            if (mode.equals("discoveryNormal")) service.getPackageManager().info.flag = false;
            start(mode.equals("discoveryLabel") ? 2 : 1, ChainService.ROOT_BLE);
            receive(0, true);
            check(29999, true);
            assert shown.equals("ready");
            check(1, true);
            check(10000, true);
            assert shown.equals("stale") && BleRelay.renewals == 0;
            if (mode.equals("discoveryBusy")) check(5000, false);
            if (mode.equals("discoveryLate")) waitMs(16000);
            if (mode.equals("discoveryTraffic")) server.deskTraffic();
            if (mode.equals("discoveryRace")) BleRelay.beforeRenew = server::deskTraffic;
            check(10000, true);
            if (mode.equals("discovery")) {
                assert BleRelay.renewals == 1;
                check(10000, true);
                check(10000, true);
                check(9999, true);
                assert BleRelay.renewals == 1;
                check(1, true);
                assert BleRelay.renewals == 2;
                receive(1, true);
                check(29999, true);
                assert BleRelay.renewals == 2 && shown.equals("ready");
            } else assert BleRelay.renewals == 0;
            assert bt.stops == 0 && bt.starts == 0 && BleRelay.started.size() == 1;
            assert ChainService.restartState() == 0;
            return;
        }
        if (mode.equals("scope")) {
            for (int label : new int[]{2,3}) {
                start(label, ChainService.ROOT_BLE);
                assert !ChainService.allowRestart(permit);
            }
            for (int role : new int[]{1,2,3,5}) {
                start(1, role);
                assert !ChainService.allowRestart(permit);
            }
            Build.MANUFACTURER = "Other";
            assert !T1Recovery.available(service);
            Build.MANUFACTURER = "SUNMI";
            Build.MODEL = "V2s";
            assert !T1Recovery.available(service);
            Build.MODEL = "V2";
            Build.VERSION.SDK_INT = 33;
            start(1, ChainService.ROOT_BLE);
            assert !T1Recovery.available(service) && !ChainService.allowRestart(permit);
            return;
        }
        start(1, ChainService.ROOT_BLE);
        assert ChainService.restartState() == 0;
        if (mode.equals("normal")) {
            service.getPackageManager().info.flag = false;
            assert !T1Recovery.available(service);
            assert !permit.begin(() -> true, () -> {}, () -> {});
            service.getPackageManager().info.metaData = null;
            assert !T1Recovery.available(service);
            assert bt.stops == 0 && bt.starts == 0;
            return;
        }
        assert T1Recovery.available(service);
        if (!mode.equals("unarmed")) assert ChainService.allowRestart(permit);
        receive(0, true);
        if (mode.equals("absent")) {
            receive(10000, false);
            receive(10000, false);
            for (int i = 0; i < 150; i++) check(10000, true);
            assert shown.equals("stale") && bt.stops == 0;
            return;
        }
        receive(10000, true);
        receive(10000, true);
        if (mode.equals("healthy")) {
            for (int i = 0; i < 150; i++) {
                check(9000, true);
                receive(1000, true);
            }
            assert bt.stops == 0 && shown.equals("ready");
            return;
        }
        check(29999, true);
        assert bt.stops == 0 && shown.equals("ready");
        check(1, true);
        if (mode.equals("unarmed")) {
            for (int i = 0; i < 150; i++) check(10000, true);
            assert bt.stops == 0 && shown.equals("stale");
            return;
        }
        assert shown.equals("inspect1") : shown;
        for (int i = 0; i < 5; i++) check(0, true);
        check(9999, true);
        assert shown.equals("inspect1");
        check(1, true);
        assert shown.equals("inspect2") && bt.stops == 0;
        switch (mode) {
            case "revoked":
                assert ChainService.allowRestart(null);
                check(10000, true);
                assert ChainService.restartState() == 0 && bt.stops == 0;
                return;
            case "gap":
                check(120000, true);
                check(10000, true);
                assert bt.stops == 0;
                return;
            case "idle":
                check(1500, false);
                check(8500, true);
                check(10000, true);
                assert bt.stops == 0;
                return;
            case "activity":
                for (int i = 0; i < 90; i++) {
                    waitMs(1500);
                    server.deskTraffic();
                    check(0, true);
                }
                check(29000, true);
                assert bt.stops == 0;
                return;
            case "fragment":
                waitMs(9999);
                server.deskTraffic();
                check(1, true);
                check(29000, true);
                assert bt.stops == 0;
                return;
            case "race":
                waitMs(10000);
                server.deskInspection(true);
                server.deskTraffic();
                Handler.drain();
                assert bt.stops == 0;
                return;
            case "desk":
                receive(9999, false);
                check(1, true);
                assert bt.stops == 0 && shown.equals("ready");
                return;
            case "disconnected":
                server.status(3, "ready");
                Handler.drain();
                for (int i = 0; i < 60; i++) check(10000, true);
                assert bt.stops == 0 && shown.equals("listen");
                return;
            case "external":
                server.status(0, "disabled");
                Handler.drain();
                check(10000, true);
                assert ChainService.restartState() == 0 && bt.stops == 0 && bt.starts == 0;
                return;
            case "stop":
                ChainService.stop(service);
                service.onDestroy();
                check(10000, true);
                assert bt.stops == 0;
                return;
            case "delayed":
                waitMs(10000);
                server.deskInspection(true);
                waitMs(30000);
                assert bt.stops == 0;
                return;
            case "noFlight": Settings.Global.flight = 0; break;
            case "inside": bt.onRead = server::deskTraffic; break;
            case "notOn": bt.state = BluetoothAdapter.STATE_OFF; break;
            case "denied": bt.mode = 1; break;
            case "error": bt.mode = 2; break;
            case "dead": bt.mode = 3; break;
            case "refuses": bt.mode = 4; break;
            case "slow": bt.mode = 5; break;
            case "once":
            case "fast":
            case "unchanged":
            case "interrupted": break;
            default: throw new AssertionError(mode);
        }
        check(9999, true);
        assert bt.stops == 0;
        check(1, true);
        assert !ChainService.allowRestart(permit);
        if (mode.equals("noFlight") || mode.equals("notOn") || mode.equals("inside")) {
            assert bt.stops == 0 && bt.starts == 0 && ChainService.restartState() == 3;
        } else if (bt.mode == 1 || bt.mode == 2) {
            assert bt.stops == 1 && bt.starts == 0 && ChainService.restartState() == 3;
        } else if (bt.mode == 3 || bt.mode == 4 || mode.equals("unchanged")) {
            if (mode.equals("unchanged")) bt.state = BluetoothAdapter.STATE_ON;
            else bt.state = BluetoothAdapter.STATE_OFF;
            for (int i = 0; i < 100; i++) waitMs(500);
            assert bt.stops == 1 && bt.starts == (bt.mode == 4 ? 3 : 0) && ChainService.restartState() == 3;
            assert BleRelay.started.size() == 2;
        } else {
            assert ChainService.restartState() == 2;
            assert shown.equals("retry") && BleRelay.started.size() == 1;
            if (mode.equals("interrupted")) {
                ChainService.stop(service);
                service.onDestroy();
            }
            if (mode.equals("fast")) {
                bt.state = BluetoothAdapter.STATE_OFF;
                waitMs(350);
                assert bt.starts == 1;
                bt.state = BluetoothAdapter.STATE_ON;
                waitMs(350);
            } else restore(bt.mode == 5);
            if (mode.equals("interrupted")) {
                assert BleRelay.started.size() == 1;
                start(1, ChainService.ROOT_BLE);
                assert ChainService.restartState() == 0;
            } else {
                assert BleRelay.started.size() == 2 && !ChainService.deskVerified();
                server.status(0, "disabled");
                server.status(4, "ready");
                server.deskContact(true);
                Handler.drain();
                assert shown.equals("retry");
                server = BleRelay.started.get(1);
                server.status(4, "ready");
                Handler.drain();
                receive(0, true);
                receive(10000, true);
                receive(10000, true);
                assert ChainService.deskVerified();
                for (int i = 0; i < 150; i++) check(10000, true);
                assert bt.stops == 1 && ChainService.restartState() == 2;
            }
        }
    }

    public static void main(String[] args) {
        new Guard().run(args[0]);
        System.out.println("PASS "+args[0]);
    }
}
