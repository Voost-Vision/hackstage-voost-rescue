package ro.voost.mesh;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;

// A local, explicit setup screen for supervised test tablets only.
public final class ChainActivity extends Activity implements ChainService.Observer {
    private static final int INK = 0xff102f30, GREEN = 0xff00684f, PAPER = 0xffeff5f1;
    private static final int GOLD = 0xffffd66b, RED = 0xff992820, SOFT = 0xff446264;
    private int position, size, mode;
    private boolean running, automatic, root, illuminated, foreground;
    private SignalScreen light;
    private Button lightSwitch, recoverySwitch;
    private boolean dedicated;
    private LinearLayout fixedArea, autoArea, destination;
    private TextView numberLabel;
    private final Button[] topology = new Button[2], roles = new Button[2], targets = new Button[3];
    private TextView heading, detail, ledIn, ledOut, counts, hint, signal;
    private EditText endpoint;
    private Button action, endDiagnostic;
    private TextView diagnostic;
    private final Runnable refreshDiagnostic = new Runnable() {
        @Override public void run() {
            String status = DiagnosticService.display(ChainActivity.this);
            if (!status.contentEquals(diagnostic.getText())) {
                diagnostic.setText(status);
                diagnostic.setVisibility(status.isEmpty() ? View.GONE : View.VISIBLE);
                endDiagnostic.setVisibility(diagnostic.getVisibility());
            }
            diagnostic.postDelayed(this, 1500);
        }
    };
    private LinearLayout config, live, modeArea;
    private final Button[] levels = new Button[3], lengths = new Button[3], modes = new Button[4];

    private boolean desk, viaRelay;
    private boolean bridge() { return automatic ? !root : position < size; }
    private int px(int dp) { return Math.round(dp * getResources().getDisplayMetrics().density); }
    private LinearLayout box(LinearLayout parent, boolean row) {
        LinearLayout view = new LinearLayout(this);
        view.setOrientation(row ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);
        if (parent != null) parent.addView(view, -1, -2);
        return view;
    }
    private TextView label(LinearLayout parent, String copy, int size, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(copy);
        t.setTextSize(size);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setPadding(0, px(6), 0, px(6));
        parent.addView(t, -1, -2);
        return t;
    }
    private void style(Button button, int bg, int fg) {
        GradientDrawable d = new GradientDrawable();
        d.setCornerRadius(px(12));
        d.setColor(bg);
        button.setBackground(d);
        button.setTextColor(fg);
    }
    private Button button(LinearLayout parent, String caption, boolean small) {
        Button b = new Button(this);
        b.setText(caption);
        b.setAllCaps(false);
        b.setTextSize(small ? 16 : 18);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setMinWidth(0);
        b.setMinimumWidth(0);
        b.setPadding(px(4), px(6), px(4), px(6));
        b.setMinimumHeight(px(small ? 46 : 54));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(small ? 0 : -1, -2, small ? 1 : 0);
        lp.setMargins(px(2), px(4), px(2), px(4));
        parent.addView(b, lp);
        return b;
    }
    private void options(LinearLayout parent, Button[] group, String... names) {
        LinearLayout row = box(parent, true);
        for (int i = 0; i < names.length; i++) {
            final int index = i;
            group[i] = button(row, names[i], true);
            group[i].setOnClickListener(v -> {
                if (group == topology) {
                    automatic = index == 1;
                    if (!automatic) {
                        position = Math.min(size, position);
                        if (mode == 3) mode = 0;
                    }
                }
                if (group == roles) root = index == 1;
                if (group == targets) { desk = index != 0; viaRelay = index == 2; }
                if (group == levels) position = index + 1;
                if (group == lengths) { size = index + 1; position = Math.min(size, position); }
                if (group == modes) mode = index;
                update();
            });
        }
    }

    @Override public void onCreate(Bundle bundle) {
        super.onCreate(bundle);
        getWindow().setStatusBarColor(INK);
        getWindow().setNavigationBarColor(INK);
        SharedPreferences p = ChainService.settings(this);
        position = p.getInt("position", 3);
        size = p.getInt("size", 3);
        int route = p.getInt("route", ChainService.FIXED);
        automatic = route != ChainService.FIXED;
        root = route == ChainService.ROOT || route == ChainService.ROOT_BLE;
        illuminated = p.getBoolean("lit", true);
        viaRelay = route == ChainService.VIA_RELAY;
        desk = route == ChainService.FIND_DESK || viaRelay;
        String origin = p.getString("origin", "");
        mode = route == ChainService.ROOT_BLE ? 3 : origin.isEmpty() ? 0 : origin.equals(ChainService.USB) ? 1 : 2;
        running = p.getBoolean("active", false);
        LinearLayout outer = box(null, false);
        outer.setBackgroundColor(PAPER);
        TextView badge = label(outer, "VOOST    /    EXERCIȚIU     •     LANȚ BLE", 15, GOLD, true);
        badge.setBackgroundColor(INK);
        badge.setGravity(Gravity.CENTER);
        badge.setMinHeight(px(46));
        ScrollView scroll = new ScrollView(this);
        outer.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        LinearLayout body = box(null, false);
        body.setPadding(px(16), px(8), px(16), px(16));
        scroll.addView(body);
        heading = label(body, "", 29, INK, true);
        detail = label(body, "", 16, SOFT, false);
        config = box(body, false);
        options(config, topology, "Ordine fixă", "Automat");
        fixedArea = box(config, false);
        label(fixedArea, "Câte tablete sunt în traseu?", 16, INK, true);
        options(fixedArea, lengths, "1", "2", "3");
        autoArea = box(config, false);
        label(autoArea, "Ce face această tabletă?", 16, INK, true);
        options(autoArea, roles, "Releu", "Capăt");
        destination = box(autoArea, false);
        label(destination, "Unde trimite?", 16, INK, true);
        options(destination, targets, "Retur de probă", "Dispecerat", "Prin releu");
        numberLabel = label(config, "", 16, INK, true);
        options(config, levels, "1", "2", "3");
        modeArea = box(config, false);
        label(modeArea, "Ce face ultima tabletă?", 16, INK, true);
        options(modeArea, modes, "Măsoară", "USB", "Rețea");
        modes[3] = button(modeArea, "Mac BLE", false);
        modes[3].setOnClickListener(v -> { mode = 3; update(); });
        endpoint = new EditText(this);
        endpoint.setSingleLine();
        endpoint.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        endpoint.setHint("Adresa stației de exercițiu");
        endpoint.setText(mode == 2 ? origin : "");
        modeArea.addView(endpoint, -1, -2);
        live = box(body, false);
        live.setPadding(px(14), px(10), px(14), px(10));
        live.setBackgroundColor(Color.WHITE);
        ledIn = label(live, "Pornim Bluetooth…", 18, INK, true);
        ledOut = label(live, "", 18, INK, true);
        counts = label(live, "", 16, INK, true);
        signal = label(live, "", 15, SOFT, false);
        signal.setVisibility(View.GONE);
        label(live, "Contorul arată pachete criptate. Doar telefonul poate confirma primirea.", 15, SOFT, false);
        hint = label(body, "", 15, SOFT, false);
        lightSwitch = button(body, "", false);
        lightSwitch.setOnClickListener(v -> {
            illuminated = !illuminated;
            ChainService.settings(this).edit().putBoolean("lit", illuminated).apply();
            update();
        });
        dedicated = T1Recovery.available(this);
        recoverySwitch = button(body, "", false);
        recoverySwitch.setOnClickListener(v -> {
            if (!dedicated || !running || !automatic || !root || position != 1 || mode != 3) return;
            if (ChainService.restartState() == 1) {
                ChainService.allowRestart(null);
                displayRecovery();
            } else if (ChainService.restartState() == 0) {
                new AlertDialog.Builder(this).setTitle("T1 · O singură repornire")
                    .setMessage("Numai în modul avion, după contact periodic cu Mac-ul, cel puțin 50 s fără trafic și trei verificări ale legăturii blocate. Se vor întrerupe temporar toate conexiunile Bluetooth de pe T1.")
                    .setNegativeButton("Renunță", null)
                    .setPositiveButton("Permite o dată", (d, w) -> {
                        if (running) ChainService.allowRestart(new T1Recovery(this));
                        displayRecovery();
                    }).show();
            }
        });
        diagnostic = label(body, "", 15, INK, true);
        diagnostic.setVisibility(View.GONE);
        endDiagnostic = button(body, "Oprește diagnosticul Wi-Fi", false);
        endDiagnostic.setVisibility(View.GONE);
        style(endDiagnostic, Color.WHITE, RED);
        endDiagnostic.setOnClickListener(v -> DiagnosticService.stopFromScreen(this));
        Button logs = button(body, "Jurnal pe tabletă", false);
        style(logs, Color.WHITE, INK);
        logs.setOnClickListener(v -> showLog());
        action = button(outer, "", false);
        action.setOnClickListener(v -> {
            if (running) { ChainService.stop(this); running = false; update(); }
            else launch(true);
        });
        setContentView(outer);
        light = new SignalScreen(this);
        update();
    }

    private void showLog() {
        new Thread(() -> {
            String lines = TraceLog.recent(getApplicationContext());
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                int lost = TraceLog.missed.get();
                AlertDialog.Builder dialog = new AlertDialog.Builder(this).setTitle("EXERCIȚIU · Jurnal local")
                    .setMessage("Ultimele 40 de evenimente, de la cel mai recent. Timp față de pornire."
                        + (lost == 0 ? "" : " Evenimente nesalvate pe disc · " + lost)
                        + "\n\n" + lines).setPositiveButton("Închide", null);
                if (!running) dialog.setNeutralButton("Șterge…", (d, w) -> new AlertDialog.Builder(this)
                    .setTitle("EXERCIȚIU · Ștergi jurnalul?")
                    .setMessage("Se pierd toate seriile de pe această tabletă.")
                    .setNegativeButton("Renunță", null)
                    .setPositiveButton("Șterge", (dd, ww) -> TraceLog.clear(getApplicationContext())).show());
                dialog.show();
            });
        }, "voost-jurnal").start();
    }

    private void select(Button[] group, int n) {
        for (int i = 0; i < group.length; i++) {
            boolean on = n == i;
            boolean enabled = group != levels || automatic || i < size;
            group[i].setEnabled(enabled);
            group[i].setSelected(on);
            style(group[i], on ? INK : Color.WHITE, on ? Color.WHITE : enabled ? INK : 0xffa8b5b4);
        }
    }
    private void displayRecovery() {
        boolean visible = dedicated && running && automatic && root && position == 1 && mode == 3;
        recoverySwitch.setVisibility(visible ? View.VISIBLE : View.GONE);
        if (!visible) return;
        int state = ChainService.restartState();
        String label = state == 1 ? "T1 · Anulează repornirea automată"
                : state == 2 ? "T1 · Încercare unică folosită"
                : state == 3 ? "T1 · Verifică manual Bluetooth"
                : "T1 · Permite o repornire Bluetooth";
        if (!label.contentEquals(recoverySwitch.getText())) {
            recoverySwitch.setText(label);
            recoverySwitch.setEnabled(state < 2);
            style(recoverySwitch, state == 1 ? GREEN : Color.WHITE, state == 1 ? Color.WHITE : state == 3 ? RED : INK);
        }
    }

    private void update() {
        heading.setText(automatic ? root ? "Capăt de traseu" : "Releu automat"
                : "Releu " + position + " din " + size);
        fixedArea.setVisibility(automatic ? View.GONE : View.VISIBLE);
        autoArea.setVisibility(automatic ? View.VISIBLE : View.GONE);
        destination.setVisibility(root ? View.GONE : View.VISIBLE);
        numberLabel.setText(automatic ? "Etichetă pentru jurnal · orice ordine" : "Poziția acestei tablete");
        select(topology, automatic ? 1 : 0);
        select(roles, root ? 1 : 0);
        select(targets, viaRelay ? 2 : desk ? 1 : 0);
        detail.setText(automatic && !root ? (viaRelay ? "Probă cu trei POS-uri. Caută un intermediar spre capăt." :
              desk ? "Caută o cale spre dispecerat." :
              "Caută o cale spre capătul de probă. Fără IP.")
            : bridge() ? "Caută prin Bluetooth numai releul " + (position + 1) + "."
            : mode == 3 ? "Dispecerat pe Mac prin Bluetooth. Fără USB sau IP."
            : mode == 0 ? "Întoarce pachetele spre stația de probă de pe telefon. Fără IP."
            : mode == 1 ? "Stație de exercițiu prin USB pe portul 18787." : "Stație de exercițiu prin rețea.");
        config.setVisibility(running ? View.GONE : View.VISIBLE);
        live.setVisibility(running ? View.VISIBLE : View.GONE);
        modeArea.setVisibility(bridge() ? View.GONE : View.VISIBLE);
        endpoint.setVisibility(mode == 2 ? View.VISIBLE : View.GONE);
        select(levels, position - 1);
        select(lengths, size - 1);
        modes[3].setVisibility(automatic && root ? View.VISIBLE : View.GONE);
        select(modes, mode);
        displayRecovery();
        lightSwitch.setText(illuminated ? "Semnal luminos · pornit" : "Semnal luminos · oprit");
        lightSwitch.setSelected(illuminated);
        style(lightSwitch, illuminated ? GREEN : Color.WHITE, illuminated ? Color.WHITE : INK);
        light.active(foreground && illuminated && running);
        hint.setTextColor(SOFT);
        hint.setText(running ? (automatic ? "Jurnal T" + position + " · " : "")
                + (illuminated ? "Verde → mesaj. Albastru ← răspuns. Lasă aplicația deschisă."
                  : "Poți stinge ecranul. Oprește releul pentru a schimba setările.")
            : bridge() && Build.VERSION.SDK_INT < 31
                ? "Pentru scanarea BLE activează Locația. Aplicația nu citește poziția GPS."
                : automatic ? "Un singur capăt. Celelalte tablete aleg singure traseul."
            : "Păstrează un singur releu la fiecare poziție. Fără asociere Bluetooth.");
        action.setText(running ? "Oprește releul" : "Pornește releul");
        style(action, running ? RED : GREEN, Color.WHITE);
    }

    private void error(String message) { hint.setTextColor(RED); hint.setText(message); }
    private void launch(boolean ask) {
        List<String> needed = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 31) {
            needed.add(Manifest.permission.BLUETOOTH_CONNECT);
            needed.add(Manifest.permission.BLUETOOTH_ADVERTISE);
            if (bridge()) needed.add(Manifest.permission.BLUETOOTH_SCAN);
        } else if (bridge()) needed.add(Manifest.permission.ACCESS_FINE_LOCATION);
        needed.removeIf(permission -> checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED);
        if (!needed.isEmpty()) {
            if (ask) requestPermissions(needed.toArray(new String[0]), 19);
            else error("Lipsește permisiunea necesară pentru Bluetooth.");
            return;
        }
        String origin = bridge() || mode == 0 || mode == 3 ? "" : mode == 1 ? ChainService.USB : endpoint.getText().toString().trim();
        if (!bridge() && mode == 2 && !NetworkRoute.valid(origin)) {
            error("Introdu o adresă HTTPS sau un server local al exercițiului.");
            return;
        }
        int route = root ? (mode == 3 ? ChainService.ROOT_BLE : ChainService.ROOT)
                : viaRelay ? ChainService.VIA_RELAY : desk ? ChainService.FIND_DESK : ChainService.FIND_ECHO;
        if (automatic ? ChainService.configureAuto(this, position, route, origin)
                : ChainService.configure(this, position, size, origin)) {
            running = true;
            ledIn.setText("Pornim Bluetooth…");
            ledOut.setText("");
            counts.setText("");
            signal.setVisibility(View.GONE);
            update();
        } else error("Android nu a putut porni releul. Reîncearcă.");
    }
    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == 19 && !running) launch(false);
    }
    @Override protected void onStart() {
        super.onStart();
        running = ChainService.settings(this).getBoolean("active", false);
        update();
        ChainService.listen(this);
        if (DiagnosticService.supported()) refreshDiagnostic.run();
        // A package replacement may have interrupted an active exercise.
        if (running && !ChainService.running()) {
            running = false;
            update();
            launch(false);
        }
    }
    @Override protected void onResume() {
        super.onResume();
        foreground = true;
        light.active(illuminated && running);
    }
    @Override protected void onPause() {
        foreground = false;
        light.active(false);
        super.onPause();
    }
    @Override protected void onDestroy() {
        light.close();
        super.onDestroy();
    }
    @Override public void traffic(int label, boolean reply) {
        light.show(label, reply);
    }
    @Override protected void onStop() {
        diagnostic.removeCallbacks(refreshDiagnostic);
        ChainService.detach(this);
        super.onStop();
    }
    private void state(TextView line, String peer, String value) {
        String text;
        switch (value) {
            case "loop": text = "retur local"; break;
            case "wait": text = "așteaptă o alertă"; break;
            case "pending": text = "așteaptă traseul"; break;
            case "ready":
                text = peer.equals("Mac BLE") && ChainService.deskVerified() ? "conectat · verificat" : "conectat";
                break;
            case "listen": text = "așteaptă legătura"; break;
            case "stale": text = "contact neconfirmat"; break;
            case "inspect1": text = "fără contact · verificare 1/3"; break;
            case "inspect2": text = "fără contact · verificare 2/3"; break;
            case "disabled": text = "Bluetooth oprit"; break;
            case "permission": text = "acces refuzat"; break;
            case "unsupported": text = "BLE indisponibil"; break;
            case "retry": text = "reîncearcă"; break;
            default: text = "caută…";
        }
        String rendered = peer + " · " + text;
        if (rendered.contentEquals(line.getText())) return;
        line.setText(rendered);
        line.setTextColor(value.equals("ready") || value.equals("loop") ? GREEN
                : value.equals("stale") || value.startsWith("inspect") ? RED : INK);
    }
    @Override public void report(boolean enabled, int position, int size, String origin,
            String lower, String upper, int received, int returned) {
        if (running != enabled || this.position != position || this.size != size) {
            running = enabled;
            this.position = position;
            this.size = size;
            update();
        }
        displayRecovery();
        state(ledIn, automatic ? "Intrare" : position == 1 ? "Telefon" : "Releu " + (position - 1), lower);
        int hops = ChainService.depth();
        String autoTarget = hops > 0 ? "Spre capăt · " + (hops - 1) + (hops == 2 ? " pas" : " pași") : "Spre capăt";
        state(ledOut, bridge() ? (automatic ? autoTarget : "Releu " + (position + 1))
            : mode == 3 ? "Mac BLE" : origin.isEmpty() ? "Măsurare" : "Stație", upper);
        String total = received + " primite    /    " + returned + " puse pe retur";
        if (!total.contentEquals(counts.getText())) counts.setText(total);
        int dbm = ChainService.signal();
        signal.setVisibility(bridge() && enabled ? View.VISIBLE : View.GONE);
        String sample = (automatic ? "Semnal spre capăt · " : "Ultimul semnal de la " + (position + 1) + " · ")
            + (dbm >= 0 || !"ready".equals(upper) ? "nemăsurat" : dbm + " dBm");
        if (!sample.contentEquals(signal.getText())) signal.setText(sample);
    }
}
