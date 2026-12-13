package ro.voost.blehop;

import android.app.Activity;
import android.graphics.Insets;
import android.os.Build;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.FrameLayout;

/** Leave the complete viewport, including the end of a scroll, inside the system bars. */
final class LabScreen {
    static void show(Activity activity, View content) {
        FrameLayout frame = new FrameLayout(activity);
        frame.setBackgroundColor(0xfff4f8fa);
        frame.addView(content);
        // Older systems and the API 33 build already fit the window for us.
        if (Build.VERSION.SDK_INT >= 35 && activity.getApplicationInfo().targetSdkVersion >= 35)
            EdgeToEdge.fit(frame);
        activity.setContentView(frame);
    }

    private static final class EdgeToEdge {
        static void fit(View frame) {
            frame.setOnApplyWindowInsetsListener((view, window) -> {
                Insets safe = window.getInsetsIgnoringVisibility(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                WindowInsetsController bars = view.getWindowInsetsController();
                if (bars != null) {
                    int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                            | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    bars.setSystemBarsAppearance(light, light);
                }
                return window;
            });
        }
    }
}
