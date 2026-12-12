package ro.voost.mesh;

import android.Manifest;
import android.app.Activity;
import android.bluetooth.BluetoothManager;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    // Serve only the packaged files under a secure Web Crypto origin.
    private static final String ORIGIN = "https://mesh.invalid/";
    private WebView page;
    private Radio session;
    private int role = -1;
    private boolean foreground;
    private boolean requesting;
    private int generation;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(Color.rgb(17, 44, 43));
        page = new WebView(this);
        page.getSettings().setJavaScriptEnabled(true);
        page.getSettings().setDomStorageEnabled(true);
        page.getSettings().setAllowFileAccess(false);
        page.getSettings().setAllowContentAccess(false);
        page.getSettings().setBlockNetworkLoads(true);
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !url.equals(ORIGIN + "index.html");
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith(ORIGIN)) {
                    String name = url.substring(ORIGIN.length());
                    String type = null;
                    if (name.equals("index.html")) type = "text/html";
                    if (name.equals("style.css")) type = "text/css";
                    if (name.equals("mesh.js") || name.equals("app.js")) type = "application/javascript";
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
        page.loadUrl(ORIGIN + "index.html");
    }

    private final class Bridge {
        @JavascriptInterface public void configure(int requested) {
            if (requested < -1 || requested > Frame.COMBINED) return;
            runOnUiThread(() -> {
                stopRadio();
                role = requested;
                startRadio();
            });
        }

        @JavascriptInterface public void send(int port, int slot, String packet) {
            runOnUiThread(() -> {
                if (session != null) session.send(port, slot, packet);
            });
        }
    }

    private void stopRadio() {
        generation++;
        if (session != null) session.close();
        session = null;
    }

    private void startRadio() {
        if (role < 0 || !foreground || session != null || requesting) return;
        if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT)
                != PackageManager.PERMISSION_GRANTED) {
            requesting = true;
            requestPermissions(new String[] { Manifest.permission.BLUETOOTH_CONNECT }, 10);
            return;
        }
        int current = ++generation;
        BluetoothManager manager = getSystemService(BluetoothManager.class);
        session = new Radio(manager == null ? null : manager.getAdapter(), role, new Radio.Events() {
            private void deliver(String script) {
                runOnUiThread(() -> {
                    if (generation == current) page.evaluateJavascript(script, null);
                });
            }

            @Override public void status(int mask, int count, String status) {
                deliver("meshLink(" + mask + "," + count + ",'" + status + "')");
            }

            @Override public void packet(int port, int slot, String packet) {
                // Frame.data restricts packet to the Base64 alphabet.
                deliver("meshFrame(" + port + "," + slot + ",'" + packet + "')");
            }
        });
        session.start();
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != 10) return;
        requesting = false;
        if (results.length == 1 && results[0] == PackageManager.PERMISSION_GRANTED) startRadio();
        else page.evaluateJavascript("meshLink(0,0,'permission')", null);
    }

    @Override protected void onStart() {
        super.onStart();
        foreground = true;
        startRadio();
    }

    @Override protected void onStop() {
        foreground = false;
        stopRadio();
        super.onStop();
    }

    @Override protected void onDestroy() {
        stopRadio();
        page.destroy();
        super.onDestroy();
    }
}
