package ro.voost.galerie;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Offline viewer for the four interactive mockups. There is no native messaging bridge. */
public final class GalleryActivity extends Activity {
    private static final String HOME = "file:///android_asset/index.html";
    private WebView page;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setStatusBarColor(Color.rgb(28, 38, 72));
        page = new WebView(this);
        page.getSettings().setJavaScriptEnabled(true);
        page.getSettings().setBlockNetworkLoads(true);
        page.getSettings().setAllowFileAccess(false);
        page.getSettings().setAllowContentAccess(false);
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !url.equals(HOME) && !url.startsWith(HOME + "#") && !url.equals("about:srcdoc");
            }
        });
        setContentView(page);
        page.loadUrl(HOME);
    }

    @Override public void onBackPressed() {
        String url = page.getUrl();
        if (url != null && url.startsWith(HOME + "#") && !url.endsWith("#galerie")) {
            page.evaluateJavascript("location.hash='galerie'", null);
        } else {
            super.onBackPressed();
        }
    }

    @Override protected void onDestroy() {
        page.destroy();
        super.onDestroy();
    }
}
