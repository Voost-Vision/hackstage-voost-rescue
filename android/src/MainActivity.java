package ro.voost.mesh;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;

public final class MainActivity extends Activity implements RelayService.Observer {
    // Serve only the packaged files under a secure Web Crypto origin.
    private static final String ORIGIN = "https://mesh.invalid/";
    private static final String INDEX = ORIGIN + "index.html";
    private WebView page;
    private boolean localPage;
    private PhoneFix fix;
    private boolean deferredRadioRequest;
    private Central session;
    private NetworkRoute network;
    private String origin = "";
    private boolean configured;
    private boolean requestedRelay;
    private boolean askedForNotifications;
    private int role = -1;
    private boolean foreground;
    private boolean requesting;
    private int generation;
    private String probeStamp = "";
    private long activeUntil;
    private int trialDepth;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(Color.rgb(17, 44, 43));
        page = new WebView(this);
        fix = new PhoneFix(this);
        page.getSettings().setJavaScriptEnabled(true);
        page.getSettings().setGeolocationEnabled(false);
        page.getSettings().setDomStorageEnabled(true);
        page.getSettings().setAllowFileAccess(false);
        page.getSettings().setAllowContentAccess(false);
        page.getSettings().setBlockNetworkLoads(true);
        page.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                if (!url.startsWith(ORIGIN) || isFinishing() || isDestroyed()) {
                    result.cancel();
                    return true;
                }
                new AlertDialog.Builder(MainActivity.this)
                    .setTitle("Resetare exercițiu").setMessage(message)
                    .setNegativeButton("Anulează", (dialog, which) -> result.cancel())
                    .setPositiveButton("Șterge", (dialog, which) -> result.confirm())
                    .setOnCancelListener(dialog -> result.cancel())
                    .show();
                return true;
            }
        });
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !INDEX.equals(url);
            }

            @Override public void onPageStarted(WebView view, String url, Bitmap icon) {
                localPage = false;
                fix.cancel();
            }

            @Override public void onPageFinished(WebView view, String url) {
                localPage = INDEX.equals(url) && INDEX.equals(view.getUrl());
                if (!localPage) fix.cancel();
            }

            @Override public void doUpdateVisitedHistory(WebView view, String url, boolean reload) {
                if (!INDEX.equals(url)) {
                    localPage = false;
                    fix.cancel();
                }
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith(ORIGIN)) {
                    String name = url.substring(ORIGIN.length());
                    String type = null;
                    if (name.equals("index.html")) type = "text/html";
                    if (name.equals("style.css") || name.equals("orbit.css") || name.equals("range.css"))
                        type = "text/css";
                    if (name.equals("mesh.js") || name.equals("app.js") || name.equals("orbit.js") ||
                            name.equals("range.js") || name.equals("trial-log.js") || name.equals("sos-fix.js"))
                        type = "application/javascript";
                    if (type != null) {
                        try {
                            return new WebResourceResponse(type, "utf-8", getAssets().open(name));
                        } catch (IOException ignored) {}
                    }
                }
                return new WebResourceResponse("text/plain", "utf-8",
                    new ByteArrayInputStream("Exercițiu · fișier indisponibil".getBytes(StandardCharsets.UTF_8)));
            }
        });
        page.addJavascriptInterface(new Bridge(), "Voost");
        setContentView(page);
        page.loadUrl(INDEX);
    }

    private final class Bridge {
        @JavascriptInterface public void prepareFix(int slot) { fix.prepare(slot); }
        @JavascriptInterface public String takeFix(int slot) { return fix.take(slot); }
        @JavascriptInterface public void cancelFix() { fix.cancel(); }

        @JavascriptInterface public void configure(int requested) {
            configureRole(requested, "");
        }

        // Include the measurement session in queued WebView callbacks. A ready
        // signal already enqueued for the previous walk cannot start a send.
        @JavascriptInterface public void configureProbe(boolean enabled, int stamp) {
            if (stamp > 0) configureRole(enabled ? Frame.COMBINED : -1, "," + stamp);
        }

        private void configureRole(int requested, String stamp) {
            if (requested < -1 || requested > Frame.COMBINED) return;
            fix.cancel();
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                stopRadio();
                probeStamp = stamp;
                role = requested;
                activeUntil = 0;
                configured = true;
                requestedRelay = RelayService.enabled(MainActivity.this);
                startRadio(true);
            });
        }

        @JavascriptInterface public void setTrialDepth(int depth) {
            if (depth != 0 && depth != 3) return;
            runOnUiThread(() -> {
                if (!isDestroyed()) trialDepth = depth;
            });
        }

        @JavascriptInterface public void setActive(int slot, boolean enabled, double until) {
            fix.cancel();
            runOnUiThread(() -> {
                if (isDestroyed() || slot != role || slot < 0 || slot >= Frame.DESK) return;
                activeUntil = enabled ? (long) until : 0;
                if (activeUntil > System.currentTimeMillis()) startRadio(true);
                else stopRadio();
            });
        }

        @JavascriptInterface public void confirmed(int slot, String packet) {
            runOnUiThread(() -> {
                if (foreground && session != null && slot == role && activeUntil > System.currentTimeMillis())
                    session.confirmed(slot, packet);
            });
        }

        @JavascriptInterface public void setRelay(boolean value) {
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                requestedRelay = value;
                if (!value) RelayService.configure(MainActivity.this, false, "");
                else startRadio(true);
            });
        }

        @JavascriptInterface public void setRoute(String value) {
            if (!"".equals(value)) fix.cancel();
            runOnUiThread(() -> {
                if (value == null || value.length() > 255 || (!value.isEmpty() && !NetworkRoute.valid(value))) {
                    route("invalid");
                    return;
                }
                if (!origin.equals(value)) {
                    origin = value;
                    closeNetwork();
                    if (configured && foreground) {
                        startNetwork();
                        if (RelayService.enabled(MainActivity.this))
                            RelayService.configure(MainActivity.this, true, origin);
                    }
                }
                route(value.isEmpty() ? "off" : "configured");
            });
        }

        @JavascriptInterface public void send(int port, int slot, String packet) {
            runOnUiThread(() -> {
                if (!foreground || (role != Frame.COMBINED && role != port)) return;
                if (role < Frame.DESK && activeUntil <= System.currentTimeMillis()) return;
                if (network != null && port == slot && port == role) network.send(slot, packet);
                if (session != null) session.send(port, slot, packet);
            });
        }
    }

    private void script(String js) {
        if (foreground && !isDestroyed()) page.evaluateJavascript("window." + js, null);
    }

    boolean canPrepareFix(int slot) {
        return Build.VERSION.SDK_INT >= 31 && foreground && configured && !requesting &&
                slot >= 0 && slot < Frame.DESK && role == slot && origin.isEmpty() && network == null &&
                activeUntil <= System.currentTimeMillis() && localPage && !isFinishing() && !isDestroyed() &&
                INDEX.equals(page.getUrl());
    }

    void checkFixGesture(ValueCallback<String> result) {
        page.evaluateJavascript("window.top === window && !document.hidden && " +
                "navigator.userActivation && navigator.userActivation.isActive", result);
    }

    void fixStatus(int slot, String state) {
        if (localPage && role == slot) script("meshFix?.(" + slot + ",'" + state + "')");
    }

    @Override public void relay(boolean enabled, int mask, int count, String state) {
        requestedRelay = enabled;
        script("meshRelay?.(" + enabled + "," + mask + "," + count + ",'" + state + "')");
    }

    @Override public void route(String state) {
        script("meshNetwork?.('" + state + "')");
    }

    private int networkGeneration;
    private void closeNetwork() {
        networkGeneration++;
        if (network != null) network.close();
        network = null;
    }

    private void startNetwork() {
        if (network != null || role < 0 || role >= Frame.DESK || origin.isEmpty()
                || activeUntil <= System.currentTimeMillis()) return;
        int current = ++networkGeneration;
        network = new NetworkRoute(origin, new NetworkRoute.Listener() {
            @Override public void reply(int slot, String packet) {
                runOnUiThread(() -> {
                    if (current == networkGeneration && slot == role)
                        script("meshFrame?.(" + slot + "," + slot + ",'" + packet + "','ip')");
                });
            }

            @Override public void status(String state) {
                runOnUiThread(() -> { if (current == networkGeneration) route(state); });
            }
        });
    }

    private void stopRadio() {
        generation++;
        if (session != null) session.close();
        session = null;
        closeNetwork();
    }

    private boolean granted(String permission) {
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    private void startRadio(boolean ask) {
        if (!configured || !foreground || requesting) return;
        startNetwork(); // An IP route can work with Bluetooth off or denied.
        boolean central = role == Frame.COMBINED || role == Frame.DESK
                || (role >= 0 && role < Frame.DESK && activeUntil > System.currentTimeMillis());
        boolean modern = Build.VERSION.SDK_INT >= 31;
        ArrayList<String> missing = new ArrayList<>();
        if (modern && (central || requestedRelay)) {
            if (!granted(Manifest.permission.BLUETOOTH_CONNECT)) missing.add(Manifest.permission.BLUETOOTH_CONNECT);
            if (central && !granted(Manifest.permission.BLUETOOTH_SCAN)) missing.add(Manifest.permission.BLUETOOTH_SCAN);
            if (requestedRelay && !granted(Manifest.permission.BLUETOOTH_ADVERTISE))
                missing.add(Manifest.permission.BLUETOOTH_ADVERTISE);
        }
        boolean notify = ask && requestedRelay && Build.VERSION.SDK_INT >= 33 && !askedForNotifications
                && !granted(Manifest.permission.POST_NOTIFICATIONS);
        // Android accepts only one permission dialog at a time. With the radio
        // permissions already granted, SOS can start immediately.
        if (ask && (notify || !missing.isEmpty()) && fix.requestingPermission()) {
            deferredRadioRequest = true;
            return;
        }
        if (notify) {
            askedForNotifications = true;
            missing.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (ask && !missing.isEmpty()) {
            requesting = true;
            requestPermissions(missing.toArray(new String[0]), 10);
            return;
        }
        boolean canConnect = !modern || granted(Manifest.permission.BLUETOOTH_CONNECT);
        if (requestedRelay) {
            if (canConnect && (!modern || granted(Manifest.permission.BLUETOOTH_ADVERTISE))) {
                RelayService.configure(this, true, origin);
            } else {
                RelayService.configure(this, false, "");
                relay(false, 0, 0, "permission");
            }
        } else relay(false, 0, 0, "disabled");
        if (!central || session != null) return;
        if (!canConnect || (modern && !granted(Manifest.permission.BLUETOOTH_SCAN))) {
            script("meshLink?.(0,0,'permission'" + probeStamp + ")");
            return;
        }
        int current = ++generation;
        String suffix = probeStamp;
        session = new Central(this, role, new Radio.Events() {
            private void deliver(String js) {
                runOnUiThread(() -> {
                    if (generation == current) script(js);
                });
            }

            @Override public void status(int mask, int count, String status) {
                deliver("meshLink?.(" + mask + "," + count + ",'" + status + "'" + suffix + ")");
            }

            @Override public void signal(int dbm) {
                if (dbm < 0 && dbm >= -127) deliver("meshSignal?.(" + dbm + suffix + ")");
            }

            @Override public void packet(int port, int slot, String packet) {
                deliver("meshFrame?.(" + port + "," + slot + ",'" + packet + "','ble'" + suffix + ")");
            }
        });
        if (role >= 0 && role < Frame.DESK && origin.isEmpty()) session.requireDeskPath(trialDepth);
        session.start();
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == PhoneFix.REQUEST) {
            fix.permissionResult();
            resumeRadioRequest();
            return;
        }
        if (code != 10) return;
        requesting = false;
        startRadio(false);
    }

    private void resumeRadioRequest() {
        if (deferredRadioRequest && foreground && !fix.requestingPermission()) {
            deferredRadioRequest = false;
            startRadio(true);
        }
    }

    @Override protected void onStart() {
        super.onStart();
        foreground = true;
        if (!requesting) requestedRelay = RelayService.enabled(this);
        RelayService.listen(this);
        startRadio(false);
    }

    @Override protected void onResume() {
        super.onResume();
        fix.resume();
        resumeRadioRequest();
    }

    @Override protected void onPause() {
        fix.pause();
        super.onPause();
    }

    @Override protected void onStop() {
        foreground = false;
        RelayService.detach(this);
        stopRadio();
        super.onStop();
    }

    @Override protected void onDestroy() {
        localPage = false;
        fix.cancel();
        RelayService.detach(this);
        stopRadio();
        page.destroy();
        super.onDestroy();
    }
}
