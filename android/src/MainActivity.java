package ro.voost.mesh;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.UUID;

public final class MainActivity extends Activity implements RelayService.Observer {
    // Serve only the packaged files under a secure Web Crypto origin.
    private static final String ORIGIN = "https://mesh.invalid/";
    private static final String INDEX = ORIGIN + "index.html";
    private WebView page;
    private volatile boolean localPage;
    private volatile String fixPage;
    private volatile String fixAction;
    private long fixActionTime;
    private PhoneFix fix;
    private boolean deferredRadioRequest;
    private Central session;
    private NetworkRoute network;
    private volatile String origin = "";
    private volatile boolean configured;
    private boolean requestedRelay;
    private boolean askedForNotifications;
    private volatile int role = -1;
    private volatile boolean foreground;
    private volatile boolean requesting;
    private int generation;
    private String probeStamp = "";
    private volatile long activeUntil;
    private volatile int trialDepth;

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
                fixPage = null;
                fixAction = null;
                fix.cancel();
            }

            @Override public void onPageFinished(WebView view, String url) {
                localPage = INDEX.equals(url) && INDEX.equals(view.getUrl());
                if (!localPage) fix.cancel();
                else if (fixPage == null) watchFixActions();
            }

            @Override public void doUpdateVisitedHistory(WebView view, String url, boolean reload) {
                if (reload || !INDEX.equals(url)) {
                    localPage = false;
                    fixPage = null;
                    fixAction = null;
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

    // Capture trusted events before the page handler. The first touchscreen
    // pointerdown often has no transient user activation. A later DOM query
    // could see a different screen, especially after accessible confirmation.
    private void watchFixActions() {
        fixPage = UUID.randomUUID().toString();
        page.evaluateJavascript(
                "(() => {" +
                "if (window !== top) return;" +
                "const mark = action => Voost.fixInput('" + fixPage + "',action);" +
                "const byId = id => document.getElementById(id);" +
                "let dialog, pointer;" +
                "function capture(e) {" +
                " if (!e.isTrusted || document.hidden) return;" +
                " const button = e.target.closest?.('button'), sheet = byId('orbitSheet');" +
                " if (!button || button.disabled || !button.isConnected) return;" +
                " const opted = button.dataset.sosFix === '1';" +
                " if (e.type === 'pointerdown') {" +
                "   if (!opted || button !== byId('sos') || sheet?.open || !e.isPrimary || e.button !== 0) return;" +
                "   pointer = e.pointerId; mark('hold');" +
                " } else if (button === byId('fixToggle')) mark('manual');" +
                " else if (sheet && !sheet.open && (button === byId('alternative') ||" +
                "          (button === byId('sos') && e.detail === 0))) {" +
                "   dialog = sheet; sheet.addEventListener('close', () => {dialog = null}, {once:true}); return;" +
                " } else if (opted && button === byId('orbitSubmit') && sheet?.open && dialog === sheet) {" +
                "   dialog = null; mark('confirm');" +
                " } else return;" +
                " setTimeout(() => mark('clear'), 0);" +
                "}" +
                "function release(e) {" +
                " if (e.isTrusted && pointer === e.pointerId) {pointer = undefined; mark('release')}" +
                "}" +
                "addEventListener('pointerdown', capture, true);" +
                "addEventListener('click', capture, true);" +
                "addEventListener('pointerup', release, true);" +
                "addEventListener('pointercancel', release, true);" +
                "addEventListener('pagehide', () => Voost.cancelFix());" +
                "document.addEventListener('visibilitychange', () => {if (document.hidden) Voost.cancelFix()});" +
                "})()", null);
    }

    private final class Bridge {
        // Only the capture listener in this document knows the page marker.
        // All input and consume calls run on WebView's single bridge thread.
        @JavascriptInterface public void fixInput(String document, String action) {
            if (document == null || !document.equals(fixPage) || !localPage || !fix.isResumed()) return;
            fixAction = action;
            fixActionTime = SystemClock.elapsedRealtime();
            if ("release".equals(action)) fix.release();
        }

        private String consumeInput(int slot) {
            String action = fixAction;
            fixAction = null;
            return canPrepareFix(slot, false) && SystemClock.elapsedRealtime() - fixActionTime < 500
                    ? action : null;
        }

        @JavascriptInterface public void prepareFix(int slot) {
            if ("manual".equals(consumeInput(slot))) fix.prepare(slot);
            else runOnUiThread(() -> fixStatus(slot, "unavailable"));
        }
        @JavascriptInterface public String takeFix(int slot) { return fix.take(slot); }
        @JavascriptInterface public void cancelFix() { fixAction = null; fix.cancel(); }
        @JavascriptInterface public void beginSosFix(int slot, int token) {
            String action = consumeInput(slot);
            if ("hold".equals(action) || "confirm".equals(action))
                fix.beginSos(slot, token, "hold".equals(action), fixActionTime);
        }
        @JavascriptInterface public void cancelSosFix(int token) { fix.cancelSos(token); }
        @JavascriptInterface public String takeSosFix(int slot, int token) { return fix.takeSos(slot, token); }
        @JavascriptInterface public void followSosFix(int slot, int token) { fix.follow(slot, token); }
        @JavascriptInterface public String takeLateFix(int slot, int token) { return fix.takeLate(slot, token); }
        @JavascriptInterface public boolean isSosFixActive(int slot, int token) { return fix.active(slot, token); }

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
            cancelFix();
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
            if (depth != trialDepth) cancelFix();
            runOnUiThread(() -> {
                if (!isDestroyed()) trialDepth = depth;
            });
        }

        @JavascriptInterface public void setActive(int slot, boolean enabled, double until) {
            fixAction = null;
            fix.radio(slot, enabled && until > System.currentTimeMillis());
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
            if (!"".equals(value) || !origin.isEmpty()) cancelFix();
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
                if (role == slot && origin.isEmpty() && !fix.canSendSos()) return;
                if (network != null && port == slot && port == role) network.send(slot, packet);
                if (session != null) session.send(port, slot, packet);
            });
        }
    }

    private void script(String js) {
        if (foreground && !isDestroyed()) page.evaluateJavascript("window." + js, null);
    }

    boolean canPrepareFix(int slot, boolean sent) {
        return Build.VERSION.SDK_INT >= 31 && foreground && configured && (sent || !requesting) &&
                slot >= 0 && slot < Frame.DESK && role == slot && origin.isEmpty() &&
                (sent || activeUntil <= System.currentTimeMillis()) && localPage && !isFinishing() && !isDestroyed();
    }

    // Called on the activity thread only. The synchronous bridge uses the
    // navigation flags above so it never waits on the WebView thread.
    boolean onFixPage() { return network == null && INDEX.equals(page.getUrl()); }

    void fixStatus(int slot, String state) {
        if (localPage && role == slot) script("meshFix?.(" + slot + ",'" + state + "')");
    }

    void sosFixStatus(int slot, int token, String state) {
        if (localPage && role == slot)
            script("meshSosFix?.(" + slot + "," + token + ",'" + state + "')");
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
        if (ask && (notify || !missing.isEmpty()) && (!fix.isResumed() || fix.requestingPermission())) {
            deferredRadioRequest = true;
            return;
        }
        if (notify) {
            askedForNotifications = true;
            missing.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (ask && !missing.isEmpty()) {
            requesting = true;
            fix.radioDialog();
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
        } else if (code == 10) {
            requesting = false;
            startRadio(false);
        } else return;
        continueAfterDialog();
    }

    // Both callbacks can arrive first. Drain a pending BLE retry before
    // starting providers or publishing a point to the WebView.
    private void continueAfterDialog() {
        if (!foreground || !fix.isResumed() || requesting || fix.requestingPermission()) return;
        if (deferredRadioRequest) {
            deferredRadioRequest = false;
            startRadio(true);
        }
        if (!requesting) fix.continueAfterDialog();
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
        continueAfterDialog();
    }

    @Override protected void onPause() {
        fixAction = null;
        fix.pause(requesting);
        super.onPause();
    }

    @Override protected void onStop() {
        fix.stop();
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
