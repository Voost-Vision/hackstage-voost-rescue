package ro.voost.blehop;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.le.ScanResult;
import android.content.Intent;
import android.os.Bundle;
import android.os.Looper;
import android.util.Log;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.RadioButton;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.function.Consumer;

public final class Probe {
    private static Main activity(String name, int api) {
        return activity(name, api, 36);
    }

    private static Main activity(String name, int api, int target) {
        return activity(new BluetoothDevice(name, api), target, null);
    }

    private static Main activity(BluetoothDevice hardware, int target, Bundle state) {
        Main[] instance = new Main[1];
        hardware.main.run(() -> {
            Main app = new Main();
            app.hardware = hardware;
            app.targetSdkVersion = target;
            app.onCreate(state);
            instance[0] = app;
        });
        return instance[0];
    }

    private static void screen() {
        Looper.reset();
        for (int api : new int[]{25, 33, 34, 35, 36, 37}) {
            assert activity("S", api, 33).frame.listener == null;
            FrameLayout frame = activity("S", api, 36).frame;
            if (api < 35) {
                assert frame.listener == null;
                continue;
            }
            // Same window, repeated dispatch, then the navigation bar moves to either side.
            for (int[] edges : new int[][]{{0,36,0,72}, {0,36,0,72}, {45,36,72,0}, {72,36,45,0}, {0,36,0,24}}) {
                WindowInsets insets = new WindowInsets(edges[0], edges[1], edges[2], edges[3]);
                assert frame.listener.onApplyWindowInsets(frame, insets) == insets;
                assert Arrays.equals(frame.padding, edges);
                assert frame.getWindowInsetsController().flags == (8 | 16);
            }
        }
        System.out.println("OK · margini și contrast simulate · ținte 33/36, portret și ambele orientări peisaj");
    }

    private static void command(Main app, String cmd, Intent extras) {
        app.hardware.main.run(() -> app.onNewIntent(extras.putExtra("cmd", cmd)));
    }

    private static Button button(Main app, String label) {
        return (Button) app.labels.stream()
                .filter(v -> v instanceof Button && label.equals(v.getText()))
                .findFirst().orElseThrow(() -> new AssertionError(label));
    }

    private static void tap(Main app, String label) {
        Button button = button(app, label);
        app.hardware.main.run(button::performClick);
    }

    private static final String COLD = "Trimite SOS A și B · la rece", WARM = "Repetă pe legătura deschisă";
    private static final String NORMAL = "Prioritate obișnuită", ACCEPTED = "Prioritate mare · cerere acceptată";

    private static String status() {
        return client.labels.get(1).getText();
    }

    private static void selection(boolean high, boolean enabled) {
        RadioButton normal = (RadioButton) button(client, "Obișnuită");
        RadioButton large = (RadioButton) button(client, "Mare");
        assert normal.isChecked() != high && large.isChecked() == high;
        assert normal.isEnabled() == enabled && large.isEnabled() == enabled;
        assert button(client, COLD).isEnabled() == enabled;
    }

    private static void choices(boolean enabled) {
        assert button(client, "Preiau A").isEnabled() == enabled;
        assert button(client, "Preiau B").isEnabled() == enabled;
    }

    private static void buttonRound(boolean warm, String pick, String priority, String label) {
        boolean high = !priority.equals("implicit");
        selection(high, true);
        choices(false);
        int connections = client.hardware.connections, scans = client.hardware.scans;
        int requests = BluetoothGatt.priority;
        Log.lines.clear();
        assert button(client, warm ? WARM : COLD).isEnabled();
        tap(client, warm ? WARM : COLD);
        tap(client, high ? "Obișnuită" : "Mare");
        selection(high, false);
        choices(false);
        assert !button(client, WARM).isEnabled();
        if (high && !warm) assert status().contains("cerere netrimisă");
        Looper.advance(2000);
        assert status().contains("A   Alertă primită\nB   Alertă primită\nDispecerat · 2 cazuri · niciunul preluat");
        assert status().contains(label) && status().contains("Alege un singur caz");
        choices(true);
        tap(client, "Preiau " + pick);
        choices(false);
        tap(client, pick.equals("A") ? "Preiau B" : "Preiau A");
        Looper.advance(1000);
        String line = result();
        verify(line, pick);
        assert line.contains("warm=" + warm + " high=" + high + " phy_pref=auto meters=-1 pick=manual timeout_ms=20000 delay_ms=-1");
        assert line.contains("priority=" + priority + " phy_request=nu");
        assert (metric(line, "link_ms") == 0) == warm;
        assert client.hardware.scans == scans + (warm ? 0 : 1);
        assert client.hardware.connections == connections + (warm ? 0 : 1);
        assert BluetoothGatt.priority == requests + (high && !warm ? 1 : 0);
        assert status().contains(warm ? "legătură reutilizată" : "la rece");
        String states = pick.equals("A") ? "A   Alertă preluată\nB   Alertă primită" : "A   Alertă primită\nB   Alertă preluată";
        assert status().contains(states + "\nDispecerat · 2 cazuri · " + pick + " preluat\n" + label);
        assert status().contains("Primiri de la start (ms) · A " + metric(line, "receiptA_ms")
                + " · B " + metric(line, "receiptB_ms") + "\nPreluare " + pick + " la "
                + metric(line, "taken" + pick + "_ms") + " ms · retur " + metric(line, "return_ms") + " ms");
        selection(high, true);
        choices(false);
        assert button(client, WARM).isEnabled();
    }

    private static void changePriority(boolean high) {
        String old = status();
        Log.lines.clear();
        tap(client, high ? "Mare" : "Obișnuită");
        selection(high, true);
        assert client.labels.stream().anyMatch(v -> v.getText().contains("legătură nouă. Pornește la rece"));
        assert !button(client, WARM).isEnabled();
        tap(client, WARM);
        assert Log.lines.isEmpty() && status().equals(old);
    }

    private static void buttons(int api, int serverApi) {
        pair(api, serverApi);
        tap(relay, "Pornește releul");
        Looper.advance(20);
        assert !button(client, WARM).isEnabled();
        buttonRound(false, "A", "implicit", NORMAL);
        changePriority(true);
        tap(client, "Obișnuită");
        buttonRound(true, "B", "implicit", NORMAL);
        changePriority(true);
        buttonRound(false, "B", "cerută", ACCEPTED);
        changePriority(false);
        tap(client, "Mare");
        buttonRound(true, "A", "cerută", ACCEPTED);

        // Android 7.1 can save before onStop. A newer system may save after it.
        Bundle state = new Bundle();
        String summary = status().substring(status().indexOf("Runda "), status().indexOf("Probă încheiată"));
        Log.lines.clear();
        client.hardware.main.run(() -> {
            if (api == 25) client.onSaveInstanceState(state);
            client.onStop();
            if (api != 25) client.onSaveInstanceState(state);
        });
        assert status().contains(summary) && !button(client, WARM).isEnabled();
        client = activity(client.hardware, client.targetSdkVersion, state);
        tap(client, "Preiau B");
        Looper.advance(1000);
        selection(true, true);
        choices(false);
        assert !button(client, WARM).isEnabled() && status().contains(summary);
        assert Log.lines.stream().noneMatch(s -> s.startsWith("START ") || s.startsWith("preluare="));
        buttonRound(false, "B", "cerută", ACCEPTED);
        changePriority(false);
        buttonRound(false, "A", "implicit", NORMAL);
        tap(client, "Oprește proba și radioul");
        tap(relay, "Oprește proba și radioul");
        assert client.labels.stream().anyMatch(v -> v.getText().startsWith("Radio oprit\n"));
        assert relay.labels.stream().anyMatch(v -> v.getText().startsWith("Radio oprit\n"));
        System.out.println("OK · butoane A/B, priorități, schimbare și revenire · API " + api + " → " + serverApi);
    }

    private static void priorityFailures() {
        setup(25, 36);
        tap(client, "Mare");
        client.hardware.deny = true;
        tap(client, COLD);
        assert client.hardware.scans == 0 && status().contains("permisiune refuzată");
        assert !status().contains("cerere refuzată");
        client.hardware.deny = false;
        BluetoothGatt.refuse = true;
        String denied = "Prioritate mare · cerere refuzată";
        buttonRound(false, "B", "refuzată", denied);
        BluetoothGatt.refuse = false;
        buttonRound(true, "A", "refuzată", denied);
        BluetoothGatt.priorityError = true;
        buttonRound(false, "A", "eroare", "Prioritate mare · eroare la cerere");
        BluetoothGatt.priorityError = false;

        // An external run without a high extra keeps its own default regardless of the selector.
        int requests = BluetoothGatt.priority;
        String automatic = attempt(new Intent());
        verify(automatic, "A");
        assert automatic.contains("high=false") && automatic.contains("priority=implicit");
        assert metric(automatic, "reaction_ms") == 300 && requests == BluetoothGatt.priority;
        selection(true, true);
        assert !button(client, WARM).isEnabled() && status().contains(NORMAL);
        assert attempt(new Intent().putExtra("warm", true).putExtra("high", true)).contains("result=indisponibil");
        assert status().contains(NORMAL);
        tap(client, "Obișnuită");
        buttonRound(true, "B", "implicit", NORMAL);
        changePriority(true);

        // The operator acts once, but no terminal receives a takeover confirmation.
        BluetoothGatt.notifies = 0;
        BluetoothGatt.dropAfter = 19;
        tap(client, COLD);
        Looper.advance(2000);
        tap(client, "Preiau A");
        Looper.advance(18000);
        BluetoothGatt.dropAfter = -1;
        noTake(result(), "expirat");
        assert metric(result(), "action_ms") == 2000 && metric(result(), "return_ms") == -1;
        assert status().contains(ACCEPTED) && status().contains("A   Alertă primită\nB   Alertă primită");
        assert status().contains("Observare · 20000 ms") && !status().contains("retur");
        choices(false);

        // Save immediately after B is chosen, before the notification can arrive.
        Log.lines.clear();
        tap(client, COLD);
        Looper.advance(2000);
        tap(client, "Preiau B");
        Bundle state = new Bundle();
        client.hardware.main.run(() -> {
            client.onSaveInstanceState(state);
            client.onStop();
        });
        client = activity(client.hardware, client.targetSdkVersion, state);
        tap(client, "Preiau A");
        Looper.advance(21000);
        noTake(result(), "oprit");
        assert status().contains("A   Alertă primită\nB   Alertă primită\nDispecerat · 2 cazuri · B preluat");
        assert status().contains(ACCEPTED) && !button(client, WARM).isEnabled();
        choices(false);

        tap(relay, "Oprește proba și radioul");
        Log.lines.clear();
        requests = BluetoothGatt.priority;
        tap(client, COLD);
        Looper.advance(20000);
        assert result().contains("result=expirat") && result().contains("priority=necerută");
        assert requests == BluetoothGatt.priority && status().contains("Prioritate mare · cerere netrimisă");
        assert status().contains("Primiri de la start (ms) · A — · B —\nObservare · 20000 ms");
        assert !button(client, WARM).isEnabled();
        System.out.println("OK · prioritate manuală pe API 25 · refuz, eroare, comandă separată, retur pierdut și releu absent");
    }

    private static String result() {
        String found = null;
        for (String line : Log.lines) if (line.startsWith("RESULT ")) {
            assert found == null : "Două rezultate pentru aceeași comandă";
            found = line;
        }
        assert found != null : Log.lines;
        return found;
    }

    private static long metric(String result, String key) {
        for (String pair : result.split(" ")) if (pair.startsWith(key + "="))
            return Long.parseLong(pair.substring(key.length() + 1));
        throw new AssertionError(key);
    }

    private static void verify(String line, String pick) {
        String other = pick.equals("A") ? "B" : "A";
        assert line.contains("result=ok ") && metric(line, "cases") == 2 : line;
        long sent = metric(line, "sent_ms");
        assert sent >= metric(line, "link_ms") && sent >= 0;
        for (String label : new String[] {"A", "B"}) {
            long desk = metric(line, "desk" + label + "_ms");
            long receipt = metric(line, "receipt" + label + "_ms");
            assert sent < desk && desk < receipt && receipt <= metric(line, "action_ms");
        }
        long taken = metric(line, "taken" + pick + "_ms");
        assert taken == metric(line, "observed_ms") && metric(line, "taken" + other + "_ms") == -1;
        assert taken > metric(line, "action_ms") && metric(line, "return_ms") == taken - metric(line, "action_ms");
        assert metric(line, "rejected") == 0;
    }

    private static Main client, relay;
    private static final List<String> observations = new ArrayList<>();
    private static void pair(int api, int serverApi) {
        Looper.reset();
        Log.lines.clear();
        client = activity("S", api);
        relay = activity("X", serverApi);
        client.hardware.join(relay.hardware, -61);
    }

    private static void setup(int api, int serverApi) {
        pair(api, serverApi);
        command(relay, "relay", new Intent());
        Looper.advance(20);
        assert Log.lines.contains("releu=activ");
        assert Ble.SERVICE.toString().equals("db714d70-4c12-4aa9-bcd1-60ce441a0de7");
        Log.lines.clear();
    }

    private static Intent coded() {
        return new Intent().putExtra("codedDiscovery", true).putExtra("timeout", 1000);
    }

    private static void codedRelay() {
        command(relay, "relay", coded());
        Looper.advance(20);
        assert Log.lines.contains("releu=activ anunț=extins tx_dbm=1") : Log.lines;
        Log.lines.clear();
    }

    private static String attempt(Intent intent) {
        Log.lines.clear();
        BluetoothGatt.writes = BluetoothGatt.notifies = 0;
        command(client, "run", intent);
        Looper.advance(3000);
        return result();
    }

    private static void codedRounds(int api, int serverApi) {
        pair(api, serverApi);
        codedRelay();
        BluetoothDevice device = client.hardware;
        device.tx = device.rx = 3;
        int rounds = 0;
        for (String pick : new String[] {"A", "B"}) {
            String line = attempt(coded().putExtra("pick", pick).putExtra("round", observations.size() + 1));
            verify(line, pick);
            observations.add(line);
            assert line.contains("warm=false high=false phy_pref=Coded");
            assert line.contains("discovery=Coded result=ok");
            assert line.contains("scan_legacy=false scan_primary=Coded scan_secondary=Coded connect_phy_request=Coded");
            assert line.contains("initial_tx=Coded initial_rx=Coded");
            assert line.contains("before_tx=Coded before_rx=Coded exchange_tx=Coded exchange_rx=Coded");
            rounds++;
            assert device.scans == rounds && device.connections == rounds;
            assert !device.settings.legacy && device.settings.phy == 3 && device.connectMask == 4;
            assert BluetoothGatt.preference == 4 && BluetoothGatt.writes == 20 && BluetoothGatt.notifies == 20;
            assert attempt(new Intent().putExtra("warm", true).putExtra("phy", "Coded")).contains("result=indisponibil");
        }
        command(relay, "stop", new Intent());
        assert relay.hardware.sets == 1 && relay.hardware.stopped == 1;
    }

    private static void noTake(String line, String result) {
        assert line.contains("result=" + result + " ") : line;
        assert metric(line, "takenA_ms") == -1 && metric(line, "takenB_ms") == -1 : line;
    }

    private static void noSend(String line, String result) {
        noTake(line, result);
        assert metric(line, "sent_ms") == -1 && metric(line, "cases") == 0 : line;
        assert metric(line, "receiptA_ms") == -1 && metric(line, "receiptB_ms") == -1 : line;
        assert BluetoothGatt.writes == 0 && BluetoothGatt.notifies == 0;
    }

    private static void unavailable() {
        pair(25, 25);
        command(relay, "relay", coded());
        assert Log.lines.contains("rol=releu discovery=Coded stare=coded_indisponibil");
        assert attempt(coded()).contains("result=indisponibil reason=coded_indisponibil");
        assert client.hardware.scans == 0 && relay.hardware.sets == 0;
        command(relay, "relay", new Intent());
        Looper.advance(20);
        verify(attempt(new Intent()), "A");

        pair(33, 37);
        BluetoothDevice device = client.hardware;
        device.enabled = false;
        assert attempt(coded()).contains("result=indisponibil reason=bluetooth_oprit");
        device.enabled = true;
        device.deny = true;
        assert attempt(coded()).contains("result=indisponibil reason=permisiune_refuzată");
        device.deny = false;
        assert attempt(coded().putExtra("warm", true)).contains("reason=opțiuni_incompatibile");
        assert attempt(coded().putExtra("phy", "2M")).contains("reason=opțiuni_incompatibile");
        for (boolean extended : new boolean[] {true, false}) {
            device.extended = relay.hardware.extended = extended;
            device.coded = relay.hardware.coded = !extended;
            Log.lines.clear();
            command(relay, "relay", coded());
            assert Log.lines.contains("stare=coded_indisponibil") && relay.hardware.sets == 0;
            noSend(attempt(coded()), "coded_indisponibil");
            assert device.scans == 0;
        }
        device.coded = device.extended = relay.hardware.coded = relay.hardware.extended = true;
        relay.hardware.adError = 5;
        Log.lines.clear();
        command(relay, "relay", coded());
        Looper.advance(20);
        assert Log.lines.contains("stare=anunț_extins_5");
        assert Log.lines.stream().noneMatch(s -> s.startsWith("releu=activ"));
        noSend(attempt(coded()), "expirat");
        assert device.connections == 0;
        relay.hardware.adError = 0;
        codedRelay();
        device.scanError = 4;
        noSend(attempt(coded()), "scanare_4");
        device.scanError = 0;
        device.busy = true;
        noSend(attempt(coded()), "gatt_deja_conectat");
        assert device.connections == 0;
        device.busy = false;
        device.tx = device.rx = 3;
        verify(attempt(coded()), "A");
    }

    private static void wrongDiscovery() {
        setup(33, 37);
        BluetoothDevice device = client.hardware;
        device.tx = device.rx = 3;
        noSend(attempt(coded()), "expirat");
        assert Log.lines.stream().anyMatch(s -> s.startsWith("raport=ignorat scan_legacy=true"));
        codedRelay();
        for (Consumer<ScanResult> change : Arrays.<Consumer<ScanResult>>asList(
                        r -> r.legacy = true, r -> r.primary = 1, r -> r.secondary = 2,
                        r -> r.secondary = 0, r -> r.connectable = false, r -> r.timestamp--,
                        r -> r.getScanRecord().getServiceUuids().clear())) {
            device.report = change;
            String line = attempt(coded());
            noSend(line, "expirat");
            assert line.contains("scan_primary=NA scan_secondary=NA connect_phy_request=nu");
            assert Log.lines.stream().anyMatch(s -> s.startsWith("raport=ignorat"));
            assert device.connections == 0;
        }
        // A later matching observation must still work during the same scan.
        Log.lines.clear();
        command(client, "run", coded().putExtra("pick", "B"));
        Looper.advance(10);
        device.report = r -> {};
        device.main.run(() -> device.observe(relay.hardware));
        Looper.advance(2000);
        verify(result(), "B");
        assert Log.lines.stream().anyMatch(s -> s.startsWith("raport=ignorat"));
        assert Log.lines.stream().anyMatch(s -> s.startsWith("raport=acceptat"));
        assert device.connections == 1;
    }

    private static void codedRefusal() {
        pair(33, 37);
        codedRelay();
        BluetoothDevice device = client.hardware;
        String fallback = attempt(coded());
        noSend(fallback, "phy_neconfirmat");
        assert fallback.contains("phy_request=nu") && fallback.contains("initial_tx=1M initial_rx=1M");
        device.tx = device.rx = 3;
        device.refusePreference = true;
        noSend(attempt(coded()), "phy_refuzat");
        device.refusePreference = false;
        relay.hardware.coded = false;
        noSend(attempt(coded()), "phy_refuzat");
        relay.hardware.coded = true;
        device.updateStatus = 1;
        noSend(attempt(coded()), "phy_neconfirmat");
        assert Log.lines.stream().noneMatch(s -> s.equals("stare=eroare_ble")) : Log.lines;
        device.updateStatus = 0;
        device.badRead = 1;
        noSend(attempt(coded()), "phy_neconfirmat");
        device.badRead = 0;
        device.throwRead = 1;
        noSend(attempt(coded()), "phy_indisponibil");
        device.throwRead = 0;
        device.skipRead = 1;
        noSend(attempt(coded()), "expirat");
        device.skipRead = 2;
        noSend(attempt(coded()), "expirat");
        device.skipRead = 3;
        String missing = attempt(coded());
        noTake(missing, "expirat");
        assert metric(missing, "receiptA_ms") >= 0 && metric(missing, "receiptB_ms") >= 0;
        assert metric(missing, "action_ms") == -1 && missing.contains("exchange_tx=NA exchange_rx=NA");
        device.skipRead = 0;
        device.changeRx = 2;
        noSend(attempt(coded()), "phy_neconfirmat");
        device.changeRx = 3;
        String changed = attempt(coded());
        noTake(changed, "phy_neconfirmat");
        assert changed.contains("exchange_tx=Coded exchange_rx=1M") && metric(changed, "action_ms") == -1;
        device.changeRx = 0;
        BluetoothGatt.dropAfter = 19;
        String lost = attempt(coded().putExtra("pick", "B"));
        noTake(lost, "expirat");
        assert metric(lost, "action_ms") >= 0 && metric(lost, "return_ms") == -1;
        BluetoothGatt.dropAfter = -1;
        verify(attempt(coded().putExtra("pick", "B")), "B");
        command(relay, "relay", new Intent());
        Looper.advance(20);
        verify(attempt(new Intent().putExtra("phy", "Coded")), "A");
        assert device.settings.legacy && device.connectMask == 1 && relay.hardware.stopped == 1;
        verify(attempt(new Intent().putExtra("phy", "Coded").putExtra("warm", true).putExtra("pick", "B")), "B");
    }

    private static void run(int api, int serverApi, boolean high, String phy, int expectedMask) {
        setup(api, serverApi);
        BluetoothGatt.priority = BluetoothGatt.preference = 0;
        for (boolean warm : new boolean[] {false, true}) {
            for (String pick : new String[] {"A", "B"}) {
                Log.lines.clear();
                int before = BluetoothGatt.priority;
                BluetoothGatt.writes = BluetoothGatt.notifies = 0;
                command(client, "run", new Intent().putExtra("pick", pick).putExtra("warm", warm)
                        .putExtra("phy", phy).putExtra("high", high));
                Looper.advance(3000);
                String line = result();
                verify(line, pick);
                assert metric(line, "reaction_ms") == 300;
                assert BluetoothGatt.writes == 20 && BluetoothGatt.notifies == 20;
                assert BluetoothGatt.priority == before + (high && !warm ? 1 : 0);
                assert BluetoothGatt.preference == expectedMask;
                assert line.contains("priority=" + (high ? "cerută" : "implicit"));
                assert line.contains("phy_request=" + (phy.equals("auto") ? "nu" : expectedMask == 0 ? "indisponibil" : "cerut"));
                assert (metric(line, "link_ms") == 0) == warm;
                assert Log.lines.stream().noneMatch(s -> s.contains("tx=2M") || s.contains("rx=Coded"));
                if (!warm && serverApi >= 26) assert Log.lines.contains("phy=citire tx=1M rx=1M");
                assert Log.lines.stream().anyMatch(s -> s.startsWith("rssi_legătură=-61 round="));
                assert line.contains("rssi_scan=" + (warm ? "NA" : "-61"));
            }
        }
        command(client, "stop", new Intent());
        command(relay, "stop", new Intent());
        Looper.advance(10000);
    }

    private static void losses() {
        setup(25, 37);
        for (int count : new int[] {0, 4, 8, 12, 16, 19}) {
            Log.lines.clear();
            BluetoothGatt.notifies = 0;
            BluetoothGatt.dropAfter = count;
            command(client, "run", new Intent().putExtra("timeout", 2500));
            Looper.advance(3000);
            String line = result();
            assert line.contains("result=expirat") && metric(line, "observed_ms") == 2500 : line;
            assert metric(line, "cases") == Math.min(count / 4, 2);
            assert (metric(line, "receiptA_ms") >= 0) == (count >= 12);
            assert (metric(line, "receiptB_ms") >= 0) == (count >= 16);
            assert (metric(line, "action_ms") >= 0) == (count >= 16);
            assert metric(line, "takenA_ms") == -1 && metric(line, "takenB_ms") == -1;
        }
        BluetoothGatt.dropAfter = -1;
        Log.lines.clear();
        command(client, "run", new Intent().putExtra("warm", true));
        assert result().contains("result=indisponibil");
        command(relay, "stop", new Intent());
        Log.lines.clear();
        command(client, "run", new Intent().putExtra("timeout", 1000));
        Looper.advance(1200);
        assert result().contains("result=expirat") && metric(result(), "link_ms") == -1;
        assert metric(result(), "cases") == 0 && metric(result(), "sent_ms") == -1;
    }

    private static void manual() {
        setup(25, 37);
        BluetoothGatt.refuse = true;
        command(client, "run", new Intent().putExtra("manual", true).putExtra("high", true));
        command(client, "take", new Intent().putExtra("pick", "A"));
        Looper.advance(2000);
        assert Log.lines.contains("primiri=2");
        assert Log.lines.stream().noneMatch(s -> s.startsWith("preluare="));
        command(client, "take", new Intent().putExtra("pick", "B"));
        command(client, "take", new Intent().putExtra("pick", "A"));
        Looper.advance(100);
        verify(result(), "B");
        assert result().contains("priority=refuzată");
        BluetoothGatt.refuse = false;
        Log.lines.clear();
        command(client, "run", new Intent().putExtra("delay", 2000));
        Looper.advance(1500);
        command(client, "stop", new Intent());
        Looper.advance(30000);
        assert result().contains("result=oprit") && metric(result(), "action_ms") == -1;
    }

    private static void integrity() {
        List<byte[]> queue = new ArrayList<>();
        Trial t = new Trial((port, slot, packet) -> queue.add(packet), 100);
        t.start(0);
        assert queue.size() == 2 && t.cases() == 0;
        byte[] a = queue.get(0), b = queue.get(1);
        t.receive(2, 1, a, 1);
        t.receive(0, 0, a, 2);
        byte[] altered = a.clone();
        altered[45] ^= 1;
        t.receive(2, 0, altered, 3);
        assert t.cases() == 0 && t.rejected == 3;
        t.receive(2, 0, a, 4);
        t.receive(2, 0, a, 5);
        t.receive(2, 1, b, 6);
        assert t.cases() == 2 && t.summary().contains("deskA_ms=4 ");
        byte[] ra = queue.get(2), rb = queue.get(4);
        t.receive(0, 0, ra, 7);
        t.receive(1, 1, ra, 8);
        t.take(0, 9);
        assert t.action == -1 && !t.both();
        t.receive(1, 1, rb, 10);
        t.take(0, 11);
        assert t.both() && !t.complete();
        byte[] taken = queue.get(5);
        t.receive(1, 1, taken, 12);
        t.receive(0, 0, ra, 13);
        assert !t.complete();
        assert t.state(0).equals("Alertă primită") && t.state(1).equals("Alertă primită");
        t.receive(0, 0, taken, 100);
        assert !t.complete();
        Trial next = new Trial((port, slot, packet) -> {}, 100);
        next.start(0);
        next.receive(2, 0, a, 1);
        next.receive(0, 0, taken, 2);
        assert next.cases() == 0 && !next.both() && next.rejected == 2;
    }

    public static void main(String[] args) throws java.io.IOException {
        assert Probe.class.desiredAssertionStatus();
        if (args.length == 1 && "api25".equals(args[0])) {
            run(25, 25, false, "auto", 0);
            buttons(25, 25);
            System.out.println("OK · API 25 simulat · A/B la rece și la cald fără AdvertisingSet și clasele noi de ecran");
            return;
        }
        screen();
        buttons(25, 36);
        buttons(36, 25);
        priorityFailures();
        for (boolean high : new boolean[] {false, true}) {
            run(25, 37, high, "auto", 0);
            run(25, 37, high, "2M", 0);
            run(37, 25, high, "Coded", 0);
            run(33, 37, high, "1M", 1);
            run(37, 33, high, "2M", 2);
            run(26, 26, high, "Coded", 4);
        }
        losses();
        manual();
        integrity();
        codedRounds(26, 33);
        codedRounds(37, 26);
        unavailable();
        wrongDiscovery();
        codedRefusal();
        if (args.length == 1) Files.write(Paths.get(args[0]), observations);
        System.out.println("OK · Coded la rece simulat · A/B, descoperire, refuz, PHY diferit sau absent, oprire și revenire");
        System.out.println("OK · simulare JVM · 48 runde A/B la rece și la cald, implicit și prioritate mare");
        System.out.println("OK · pierderi, releu absent, operator manual, oprire, integritate, duplicate și expirare");
    }
}
