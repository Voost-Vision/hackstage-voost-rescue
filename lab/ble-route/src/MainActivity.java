package ro.voost.lab.route;

import android.app.Activity;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.View;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import java.util.Arrays;

public final class MainActivity extends Activity {
    private static final String[] MODES = {"fixed", "auto", "end"};
    private Spinner mode, node, count;
    private CheckBox priority;
    private Button toggle;
    private TextView state, totals;
    private Plan pending;
    private boolean approved;
    private Plan shown;

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    private TextView label(LinearLayout parent, String message, int size) {
        TextView view = new TextView(this);
        view.setText(message);
        view.setTextSize(size);
        view.setTextColor(0xff143044);
        view.setPadding(0, dp(8), 0, dp(4));
        parent.addView(view);
        return view;
    }

    private Spinner select(LinearLayout parent, String title, String... options) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.VERTICAL);
        parent.addView(row, new LinearLayout.LayoutParams(0, -2, 1));
        label(row, title, 15);
        Spinner selector = new Spinner(this);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item, options);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        selector.setAdapter(adapter);
        selector.setContentDescription(title);
        selector.setMinimumHeight(dp(48));
        row.addView(selector, -1, -2);
        return selector;
    }

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(18), dp(12), dp(18), dp(16));
        ScrollView scroll = new ScrollView(this);
        root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(panel);
        TextView header = label(panel, "EXERCIȚIU  ·  Releu BLE", 22);
        header.setTypeface(Typeface.DEFAULT_BOLD);
        header.setTextColor(0xff006553);
        state = label(panel, "Oprit", 18);
        totals = label(panel, "Doar date fictive. Releul continuă cu ecranul stins. Îl poți opri și din notificare.", 16);
        LinearLayout roles = new LinearLayout(this), numbers = new LinearLayout(this);
        panel.addView(roles);
        panel.addView(numbers);
        mode = select(roles, "Rol", "Ordine fixă", "Automat · releu", "Automat · capăt");
        node = select(numbers, "Număr propriu", "1", "2", "3");
        count = select(numbers, "Total relee", "1", "2", "3");
        priority = new CheckBox(this);
        priority.setText("Cere prioritate mare spre următorul releu");
        priority.setMinHeight(dp(48));
        panel.addView(priority);
        AdapterView.OnItemSelectedListener update = new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> view, View item, int position, long id) {
                priorityControl();
            }
            @Override public void onNothingSelected(AdapterView<?> view) { priorityControl(); }
        };
        mode.setOnItemSelectedListener(update);
        node.setOnItemSelectedListener(update);
        count.setOnItemSelectedListener(update);
        priorityControl();
        label(panel, "Fix · 1 stă lângă terminal. Ultimul întoarce pachetele.\n"
                + "Automat · alege un singur capăt și numere diferite de la 1 la total. "
                + "Verifică scurtăturile pe releul care primește de la terminal.", 15);
        label(panel, "Pentru scanare, Android 7–11 cere permisiunea de locație. Aplicația nu citește poziția.", 14);
        toggle = new Button(this);
        toggle.setText("Pornește releul");
        toggle.setOnClickListener(v -> {
            if (RelayService.plan() != null || pending != null) Control.stop();
            else command("start", MODES[mode.getSelectedItemPosition()] + ":" + node.getSelectedItem()
                    + ":" + count.getSelectedItem() + (priority.isChecked() ? ":high" : ""));
        });
        toggle.setSingleLine(false);
        toggle.setMinHeight(dp(56));
        root.addView(toggle, -1, -2);
        LabScreen.show(this, root);
    }

    private void priorityControl() {
        int role = mode.getSelectedItemPosition();
        int own = node.getSelectedItemPosition(), total = count.getSelectedItemPosition();
        boolean outgoing = role == 0 ? own < total : role == 1 && total > 0 && own <= total;
        if (!outgoing) priority.setChecked(false);
        priority.setEnabled(mode.isEnabled() && outgoing);
    }

    private void controls(boolean idle) {
        mode.setEnabled(idle);
        node.setEnabled(idle);
        count.setEnabled(idle);
        priorityControl();
        toggle.setText(idle ? "Pornește releul" : "Oprește releul");
    }

    private void showPlan(Plan p) {
        if (shown == p) return;
        shown = p;
        mode.setSelection(Arrays.asList(MODES).indexOf(p.mode));
        node.setSelection(p.node - 1);
        count.setSelection(p.size - 1);
        priority.setChecked(p.highPriority);
        controls(false);
    }

    String command(String method, String arg) {
        if (!"start".equals(method)) return "BAD_COMMAND";
        if (Control.foreground != this || !RelayService.unlocked(this)) return "NO_UI";
        if (RelayService.plan() != null || Control.waiting != null) return "BUSY";
        Plan p = Plan.parse(arg);
        if (p == null) {
            state.setText("Verifică numărul și totalul. Pentru un singur releu automat alege Capăt.");
            return "BAD_PLAN";
        }
        showPlan(p);
        String[] permissions = RelayService.missing(this, p);
        if (permissions.length == 0) return RelayService.request(this, p);
        pending = p;
        Control.waiting = this;
        state.setText("Aștept permisiunile Android.");
        requestPermissions(permissions, 1);
        return "PERMISSION";
    }

    void cancelPermission() {
        if (Control.waiting == this) Control.waiting = null;
        pending = null;
        approved = false;
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] grants) {
        super.onRequestPermissionsResult(code, names, grants);
        if (code != 1 || pending == null) return;
        if (grants.length == 0 || RelayService.missing(this, pending).length != 0) {
            cancelPermission();
            RelayService.reject("PERMISSION");
            return;
        }
        approved = true;
        continueStart();
    }

    // Android may report the result before onResume. Going home cancels the request.
    private void continueStart() {
        if (!approved || Control.foreground != this) return;
        Plan plan = pending;
        cancelPermission();
        RelayService.request(this, plan);
    }

    private static String describe(String state) {
        switch (state) {
            case "pending": return "aștept legătura spre capăt";
            case "starting": return "pornesc";
            case "listen": return "aștept un client";
            case "dial": return "caut vecinul";
            case "loop": return "întorc aici pachetele";
            case "ready": return "conectat";
            case "unsupported": return "funcție BLE indisponibilă";
            case "disabled": return "Bluetooth oprit";
            case "permission": return "fără permisiune";
            default: return "reîncerc";
        }
    }

    private static String path(String digits) {
        return "R" + digits.replaceAll("(?<=.)(?=.)", " → R");
    }

    void refresh() {
        if (pending != null) return;
        Plan p = RelayService.plan();
        if (p == null) {
            shown = null;
            controls(true);
            state.setText(RelayService.idleText());
            totals.setText("Doar date fictive. Releul continuă cu ecranul stins. Îl poți opri și din notificare.");
            return;
        }
        showPlan(p);
        Relay r = RelayService.current();
        if (r == null) {
            state.setText("Pornesc releul…");
            return;
        }
        String route = r.labels.isEmpty() ? "" : "\nCale disponibilă  " + path(r.labels);
        String entry = r.entry.isEmpty() ? "" : "\nUltima intrare de la terminal  " + path(r.entry)
                + (r.entry.length() < r.plan.size ? " · scurtătură" : "");
        state.setText("Activ · R" + r.plan.node + " din " + r.plan.size + (r.plan.end ? " · capăt" : " · releu")
                + "\nSpre capăt  " + describe(r.upstream) + (r.dbm == 0 ? "" : " · " + r.dbm + " dBm")
                + "\nIntrare  " + describe(r.downstream) + route + entry);
        totals.setText("Cadre primite  " + r.received + "   ·   Notificări complete  " + r.notified
                + (r.plan.end ? "" : "\nScrieri complete  " + r.written + "   ·   Revenite  " + r.replies)
                + "\nErori și pierderi locale  " + r.drops + "   ·   Rânduri ratate  " + TraceLog.missed.get()
                + "\nPoți bloca ecranul. Oprește releul aici sau din notificare.");
    }

    @Override protected void onResume() {
        super.onResume();
        Control.foreground = this;
        continueStart();
        refresh();
    }

    @Override protected void onPause() {
        if (Control.foreground == this) Control.foreground = null;
        super.onPause();
    }

    @Override protected void onStop() {
        cancelPermission();
        super.onStop();
    }
}
