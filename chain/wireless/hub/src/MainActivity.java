package ro.voost.hub;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

public final class MainActivity extends Activity {
    private static final String WIFI = Manifest.permission.NEARBY_WIFI_DEVICES;
    private static final String NOTIFY = Manifest.permission.POST_NOTIFICATIONS;
    private static final int INK = 0xff142c35;
    private static final int MUTED = 0xff435c63;
    private final TextView[] rows = new TextView[3];
    private TextView status, timer;
    private Button start, stop;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(INK);
        LinearLayout page = column();
        page.setBackgroundColor(0xfff3f6f7);
        TextView header = label(page, "EXERCIȚIU   /   Voost · Diagnostic", 17, 0xffffe39b, true);
        header.setBackgroundColor(INK);
        header.setPadding(dp(20), dp(14), dp(20), dp(14));

        ScrollView scroll = new ScrollView(this);
        page.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        LinearLayout body = column();
        body.setPadding(dp(20), dp(20), dp(20), dp(22));
        scroll.addView(body);
        status = label(body, "", 23, INK, true);
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        timer = label(body, "", 16, MUTED, false);

        LinearLayout controls = new LinearLayout(this);
        controls.setPadding(0, dp(12), 0, dp(16));
        body.addView(controls);
        start = button(controls, "Pornește", 0xff006857);
        stop = button(controls, "Oprește", 0xff9b332c);
        start.setOnClickListener(v -> {
            if (allowed(WIFI) && allowed(NOTIFY)) command(HubService.START);
            else requestPermissions(new String[]{WIFI, NOTIFY}, 1);
        });
        stop.setOnClickListener(v -> command(HubService.STOP));

        label(body, "Tablete", 19, INK, true);
        for (int i = 0; i < rows.length; i++) {
            LinearLayout row = new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setBackgroundColor(0xffffffff);
            row.setPadding(dp(14), dp(12), dp(14), dp(12));
            LinearLayout.LayoutParams space = new LinearLayout.LayoutParams(-1, -2);
            space.topMargin = dp(6);
            body.addView(row, space);
            label(row, "Tableta " + (i + 1), 16, INK, true).setPadding(0, 0, dp(14), 0);
            rows[i] = label(row, "", 16, MUTED, false);
            rows[i].setLayoutParams(new LinearLayout.LayoutParams(0, -2, 1));
            rows[i].setGravity(Gravity.END);
        }
        label(body, "Pregătirea probei", 19, INK, true).setPadding(0, dp(20), 0, dp(4));
        label(body, "1. Pornește diagnosticul. Permite accesul la dispozitive din apropiere și notificările. "
                + "Rețeaua locală nu oferă internet.\n\n"
                + "2. Folosește câte o poziție diferită pe fiecare tabletă. Verifică stările aici, apoi treci în Voost. "
                + "Poți stinge ecranul.\n\n"
                + "3. La final, apasă Oprește aici sau în notificare. Eliminarea aplicației din Recente încheie proba.",
                16, MUTED, false);
        setContentView(page);
    }

    private boolean allowed(String permission) {
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] grants) {
        super.onRequestPermissionsResult(code, permissions, grants);
        if (code != 1 || HubService.deadline != 0) return;
        if (grants.length > 0 && allowed(WIFI) && allowed(NOTIFY)) {
            command(HubService.START);
        } else {
            HubService.message = "Pornire anulată. În setările aplicației permite "
                    + (allowed(WIFI) ? "notificările." : "accesul la dispozitive din apropiere.");
            render();
        }
    }

    private void command(String action) {
        Intent intent = new Intent(this, HubService.class).setAction(action);
        try {
            if (HubService.START.equals(action)) {
                start.setEnabled(false);
                startForegroundService(intent);
            } else {
                startService(intent);
                render();
            }
        } catch (RuntimeException e) {
            HubService.message = "Android a refuzat comanda. Încearcă din nou cu aplicația deschisă.";
            render();
        }
    }

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            render();
            status.postDelayed(this, 1_000);
        }
    };

    @Override protected void onStart() {
        super.onStart();
        tick.run();
    }

    @Override protected void onStop() {
        status.removeCallbacks(tick);
        super.onStop();
    }

    private void render() {
        boolean running = HubService.deadline != 0;
        start.setEnabled(!running);
        stop.setEnabled(running);
        show(status, HubService.message);
        long left = Math.max(0, HubService.deadline - SystemClock.elapsedRealtime());
        show(timer, running ? "Oprire automată în " + ((left + 59_999) / 60_000) + " min"
                : "Oprire automată după 90 min");
        for (int i = 0; i < rows.length; i++) {
            String state = HubService.tablets == null ? null : HubService.tablets[i];
            show(rows[i], state == null || state.isEmpty() ? "Fără date" : state);
        }
    }

    private static void show(TextView view, String text) {
        if (!text.contentEquals(view.getText())) view.setText(text);
    }

    private LinearLayout column() {
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        return column;
    }

    private TextView label(LinearLayout parent, String text, int size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(size);
        view.setTextColor(color);
        if (bold) view.setTypeface(Typeface.DEFAULT_BOLD);
        parent.addView(view);
        return view;
    }

    private Button button(LinearLayout parent, String title, int color) {
        Button button = new Button(this);
        button.setText(title);
        button.setTextSize(17);
        button.setAllCaps(false);
        button.setMinHeight(dp(56));
        button.setTextColor(0xffffffff);
        button.setBackgroundTintList(new ColorStateList(
                new int[][]{{android.R.attr.state_enabled}, {}}, new int[]{color, 0xff62747b}));
        parent.addView(button, new LinearLayout.LayoutParams(0, -2, 1));
        return button;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
