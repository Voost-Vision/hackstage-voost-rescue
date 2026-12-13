package ro.voost.blehop;

import android.Manifest;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.*;
import android.util.Log;
import android.view.WindowManager;
import android.widget.*;

public final class Main extends Activity {
    private static final String TAG = "VoostHop";
    private final Handler timer = new Handler(Looper.getMainLooper());
    private TextView status, details, priorityHint;
    private RadioButton ordinary, high;
    private Button cold, repeat, takeA, takeB;
    private String lastRound = "";
    private Ble radio;
    private Trial trial;
    private long start, linkMs;
    private int choice, delay, number;
    private boolean manual, scheduled, warm, canTake;
    private String config = "", last = "Oprit";
    private Intent pending;
    private long now() { return SystemClock.elapsedRealtime() - start; }
    private boolean running() { return trial != null && trial.end < 0; }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        float density = getResources().getDisplayMetrics().density;
        int inset = (int) (12 * density);
        page.setPadding(inset, inset, inset, inset);
        TextView header = new TextView(this);
        header.setText("VOOST   /   EXERCIȚIU BLE");
        header.setTextSize(19);
        header.setTextColor(Color.rgb(0, 94, 89));
        page.addView(header);
        status = new TextView(this);
        status.setTextSize(16);
        status.setTextColor(0xff143044);
        status.setPadding(0, inset / 2, 0, inset / 2);
        page.addView(status);
        LinearLayout row = new LinearLayout(this);
        takeA = button(row, "Preiau A", "take", "A");
        takeB = button(row, "Preiau B", "take", "B");
        page.addView(row);
        priorityHint = new TextView(this);
        priorityHint.setTextColor(0xff005e59);
        priorityHint.setTextSize(15);
        priorityHint.setPadding(0, inset / 2, 0, 0);
        page.addView(priorityHint);
        RadioGroup options = new RadioGroup(this);
        options.setOrientation(LinearLayout.HORIZONTAL);
        ordinary = option(options, "Obișnuită", (int) (48 * density));
        high = option(options, "Mare", (int) (48 * density));
        if (state != null) {
            lastRound = state.getString("lastRound", "");
            number = state.getInt("number");
        }
        (state != null && state.getBoolean("high") ? high : ordinary).setChecked(true);
        options.setOnCheckedChangeListener((group, id) -> render());
        page.addView(options);
        cold = button(page, "Trimite SOS A și B · la rece", "run", "A");
        repeat = button(page, "Repetă pe legătura deschisă", "warm", "A");
        LinearLayout controls = new LinearLayout(this);
        button(controls, "Oprește proba și radioul", "stop", "A");
        button(controls, "Pornește releul", "relay", "A");
        page.addView(controls);
        details = new TextView(this);
        details.setTextColor(0xff143044);
        details.setTextSize(15);
        details.setTextIsSelectable(true);
        page.addView(details);
        ScrollView scroll = new ScrollView(this);
        scroll.addView(page);
        LabScreen.show(this, scroll);
        render();
        if (state == null) command(getIntent());
    }

    private RadioButton option(RadioGroup group, String label, int height) {
        RadioButton option = new RadioButton(this);
        option.setText(label);
        option.setTextSize(16);
        option.setMinimumHeight(height);
        group.addView(option, new RadioGroup.LayoutParams(0, -2, 1));
        return option;
    }

    private Button button(LinearLayout row, String label, String cmd, String pick) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setSingleLine(false);
        b.setOnClickListener(v -> {
            boolean warm = cmd.equals("warm");
            Intent intent = new Intent().putExtra("cmd", warm ? "run" : cmd)
                    .putExtra("pick", pick).putExtra("manual", true).putExtra("warm", warm);
            if (warm || cmd.equals("run")) intent.putExtra("high", high.isChecked());
            command(intent);
        });
        if (row.getOrientation() == LinearLayout.HORIZONTAL)
            row.addView(b, new LinearLayout.LayoutParams(0, -2, 1));
        else row.addView(b);
        return b;
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        command(intent);
    }

    private void command(Intent intent) {
        String cmd = intent.getStringExtra("cmd");
        if (cmd == null) return;
        String pick = intent.getStringExtra("pick");
        if (pick != null && !"A".equals(pick) && !"B".equals(pick)) { note("alegere_invalidă"); return; }
        int slot = "B".equals(pick) ? 1 : 0;
        if ("stop".equals(cmd)) {
            pending = null;
            stop("oprit");
            return;
        }
        if ("take".equals(cmd)) {
            if (running() && manual && canTake) take(slot);
            else note("preluare_indisponibilă");
            return;
        }
        boolean relay = "relay".equals(cmd);
        if (!relay && !"run".equals(cmd)) { note("comandă_invalidă"); return; }
        boolean coded = intent.getBooleanExtra("codedDiscovery", false);
        if (coded && Build.VERSION.SDK_INT < 26) {
            unavailable(intent, "coded_indisponibil");
            return;
        }
        String[] permissions = Build.VERSION.SDK_INT >= 31
                ? new String[] { Manifest.permission.BLUETOOTH_CONNECT,
                        relay ? Manifest.permission.BLUETOOTH_ADVERTISE : Manifest.permission.BLUETOOTH_SCAN }
                : relay ? new String[0] : new String[] { Manifest.permission.ACCESS_FINE_LOCATION };
        for (String p : permissions) {
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) {
                pending = intent;
                requestPermissions(permissions, 1);
                return;
            }
        }
        try {
            BluetoothManager manager = getSystemService(BluetoothManager.class);
            BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
            if (adapter == null || !adapter.isEnabled()) { unavailable(intent, "bluetooth_oprit"); return; }
            if (relay) {
                stop("înlocuit");
                keep(true);
                Relay r = new Relay(this, adapter, coded);
                radio = r;
                trial = null;
                lastRound = "";
                note("rol=releu " + (coded ? "discovery=Coded " : "") + Ble.describe(adapter));
                r.run(r::start);
            } else begin(intent, slot, adapter, null);
        } catch (RuntimeException error) { fail("inițializare"); }
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        Intent intent = pending;
        pending = null;
        if (intent == null) return;
        if (results.length == 0) { unavailable(intent, "permisiune_refuzată"); return; }
        for (int result : results) if (result != PackageManager.PERMISSION_GRANTED) {
            unavailable(intent, "permisiune_refuzată");
            return;
        }
        command(intent);
    }

    private void unavailable(Intent intent, String reason) {
        if (intent.getBooleanExtra("codedDiscovery", false) && "run".equals(intent.getStringExtra("cmd"))) {
            begin(intent, "B".equals(intent.getStringExtra("pick")) ? 1 : 0, null, reason);
        } else if (intent.getBooleanExtra("codedDiscovery", false)) {
            stop(reason);
            trial = null;
            lastRound = "";
            note("rol=releu discovery=Coded stare=" + reason);
        } else if ("permisiune_refuzată".equals(reason)) note(reason);
        else fail(reason);
    }

    private void begin(Intent intent, int slot, BluetoothAdapter adapter, String unavailable) {
        boolean repeat = intent.getBooleanExtra("warm", false);
        boolean high = intent.getBooleanExtra("high", false);
        boolean coded = intent.getBooleanExtra("codedDiscovery", false);
        String phy = intent.getStringExtra("phy");
        if (phy == null) phy = "auto";
        if (coded && "auto".equals(phy)) phy = "Coded";
        int preference = "auto".equals(phy) ? 0 : "1M".equals(phy) ? 1 : "2M".equals(phy) ? 2 : "Coded".equals(phy) ? 4 : -1;
        int timeout = intent.getIntExtra("timeout", 20000);
        int pause = intent.getIntExtra("delay", 300);
        int meters = intent.getIntExtra("meters", -1);
        if (preference < 0 || timeout < 250 || timeout > 300000 || pause < 0 || pause > 300000
                || meters < -1 || meters > 10000) { note("parametri_invalizi"); return; }
        if (running()) { note("rundă_în_curs"); return; }
        warm = repeat;
        if (!warm) stop("înlocuit");
        number = intent.getIntExtra("round", number + 1);
        manual = intent.getBooleanExtra("manual", false);
        choice = slot;
        scheduled = false;
        canTake = false;
        delay = pause;
        linkMs = -1;
        config = "round=" + number + " warm=" + warm + " high=" + high + " phy_pref=" + phy
                + " meters=" + meters + " pick=" + (manual ? "manual" : slot == 0 ? "A" : "B")
                + " timeout_ms=" + timeout + " delay_ms=" + (manual ? -1 : delay)
                + (coded ? " discovery=Coded" : "");
        if (coded && (unavailable != null || warm || preference != BluetoothDevice.PHY_LE_CODED_MASK)) {
            if (!warm) {
                trial = null;
                lastRound = "";
            }
            note("RESULT " + config + " result=indisponibil reason="
                    + (unavailable != null ? unavailable : "opțiuni_incompatibile") + " observed_ms=0");
            return;
        }
        if (!warm) radio = new Client(this, adapter, high, preference, coded);
        Client c = radio instanceof Client ? (Client) radio : null;
        if (warm && (c == null || !c.channel.ready() || c.channel.busy()
                || c.codedDiscovery || c.high != high || c.preference != preference)) {
            note("RESULT " + config + " result=indisponibil observed_ms=0");
            return;
        }
        keep(true);
        start = SystemClock.elapsedRealtime();
        trial = new Trial(c, timeout);
        note("START " + config + " " + Ble.describe(adapter));
        timer.postDelayed(() -> finishRound("expirat"), Math.max(0, timeout - now()));
        if (warm) c.run(this::ready);
        else c.run(c::start);
    }

    void ready() {
        if (!running()) return;
        linkMs = warm ? 0 : now();
        note("legătură_ms=" + linkMs);
        trial.start(now());
        render();
    }

    void receive(int port, int slot, byte[] packet) {
        if (!running()) return;
        trial.receive(port, slot, packet, now());
        if (trial.complete()) { finishRound("ok"); return; }
        if (running() && trial.both() && !scheduled) {
            scheduled = true;
            Client client = (Client) radio;
            if (client.codedDiscovery) client.checkExchange();
            else receipts();
        }
        render();
    }

    void receipts() {
        canTake = true;
        if (!manual) timer.postDelayed(() -> take(choice), delay);
        note("primiri=2");
    }

    private void take(int slot) {
        if (!running() || trial.selected >= 0) return;
        radio.run(() -> trial.take(slot, now()));
        if (trial.selected >= 0) note("preluare=" + (slot == 0 ? "A" : "B") + " ms=" + trial.action);
    }

    private void finishRound(String result) {
        timer.removeCallbacksAndMessages(null);
        if (trial.end < 0) trial.end = now();
        Client c = (Client) radio;
        lastRound = report(c);
        if (!trial.complete() || c.codedDiscovery) closeRadio();
        note("RESULT " + config + " result=" + result + " link_ms=" + linkMs
                + " priority=" + c.priority + " phy_request=" + c.requested + c.evidence()
                + " rssi_scan=" + (warm ? "NA" : c.scanRssi) + trial.summary());
        if (trial.complete() && !c.codedDiscovery) c.run(() -> c.sample(number));
    }

    private void keep(boolean on) {
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private void closeRadio() {
        if (radio != null) radio.close();
        radio = null;
        keep(false);
    }

    void fail(String reason) { stop(reason); }
    private void stop(String reason) {
        if (running()) finishRound(reason);
        closeRadio();
        note("stare=" + reason);
    }

    void note(String message) {
        Log.i(TAG, message);
        if (message.startsWith("RESULT ")) {
            last = message.contains(" result=ok ") ? "Probă încheiată"
                    : message.contains(" result=expirat ") ? "Timp expirat · vezi confirmările primite"
                    : message.contains(" result=indisponibil ") ? "Repornește la rece cu opțiunile alese"
                    : "Probă întreruptă";
        } else if (message.startsWith("START ")) last = "Pregătesc proba";
        else if (message.equals("primiri=2") && manual) last = "Alege un singur caz";
        // Keep samples in the log without replacing the outcome or the operator prompt.
        else if (!message.startsWith("rssi_legătură=") && !message.startsWith("phy="))
            last = message.split(" ")[0].replace('=', ' ').replace('_', ' ');
        String history = message + "\n" + details.getText();
        details.setText(history.substring(0, Math.min(3000, history.length())));
        render();
    }

    private String report(Client client) {
        return "Runda " + number + (warm ? " · legătură reutilizată" : " · la rece")
                + (manual ? " · manual" : " · automat")
                + "\nA   " + trial.state(0) + "\nB   " + trial.state(1)
                + "\nDispecerat · " + trial.cases() + " cazuri · "
                + (trial.selected < 0 ? "niciunul preluat" : trial.selected == 0 ? "A preluat" : "B preluat")
                + "\n" + client.priorityLabel() + trial.times();
    }

    private String visibleRound() {
        return running() ? report((Client) radio) : lastRound;
    }

    private void render() {
        boolean active = running();
        Client client = radio instanceof Client ? (Client) radio : null;
        String title = radio instanceof Relay ? "Releu · doar pachete cifrate" : radio == null ? "Radio oprit" :
                active ? "" : "Legătură deschisă";
        String summary = visibleRound();
        status.setText((title.isEmpty() ? "" : title + "\n") + (summary.isEmpty() ? "" : summary + "\n") + last);

        boolean choose = active && manual && canTake && trial.selected < 0;
        takeA.setEnabled(choose);
        takeB.setEnabled(choose);
        ordinary.setEnabled(!active);
        high.setEnabled(!active);
        cold.setEnabled(!active);
        boolean matches = client != null && client.high == high.isChecked()
                && !client.codedDiscovery && client.preference == 0;
        repeat.setEnabled(!active && matches && client.channel.ready());
        priorityHint.setText(active ? "Prioritate pentru pornirea manuală"
                : matches ? "Prioritate · poți repeta pe legătură"
                : client == null ? "Prioritate · pornește la rece"
                : "Prioritate · e nevoie de o legătură nouă. Pornește la rece.");
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        // Restore only the visible observations and choice, never the live trial or its keys.
        state.putString("lastRound", visibleRound());
        state.putInt("number", number);
        state.putBoolean("high", high.isChecked());
    }

    @Override protected void onStop() {
        if (pending == null) stop("oprit");
        super.onStop();
    }
}
