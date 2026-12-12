package ro.voost.mesh;

import android.app.Activity;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;

/** Local frame indication only. All calls run on the activity's UI thread. */
final class SignalScreen extends View {
    private static final int GREEN = 0xff52ff58, BLUE = 0xff42afff, INK = 0xff061d2b;
    private static final int HOLD_MS = 700, QUIET_MS = 4000;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Window window;
    private int previousFlags, previousTop, previousBottom;
    private boolean active, closed, showing, controls, reply, holding, lastReply;
    private int currentLabel, pendingLabel, lastLabel;
    private float previousBrightness;
    private String tablet, banner;

    SignalScreen(Activity activity) {
        super(activity);
        window = activity.getWindow();
        paint.setTypeface(Typeface.create("sans-serif-black", Typeface.NORMAL));
        paint.setTextAlign(Paint.Align.CENTER);
        setFocusable(false);
        setClickable(false);
    }

    void active(boolean enabled) {
        if (closed || active == enabled) return;
        active = enabled;
        if (enabled && getParent() == null) {
            window.addContentView(this, new ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        }
        setKeepScreenOn(enabled);
        if (!enabled) hide();
    }

    void show(int label, boolean isReply) {
        if (!active || label < 1 || label > 3) return;
        lastLabel = label;
        lastReply = isReply;
        if (!showing) {
            if (controls) return;
            showing = true;
            setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);
            previousBrightness = window.getAttributes().screenBrightness;
            brightness(WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_FULL);
            previousFlags = window.getDecorView().getSystemUiVisibility();
            previousTop = window.getStatusBarColor();
            previousBottom = window.getNavigationBarColor();
            window.getDecorView().setSystemUiVisibility(previousFlags | SYSTEM_UI_FLAG_FULLSCREEN
                    | SYSTEM_UI_FLAG_HIDE_NAVIGATION | SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | SYSTEM_UI_FLAG_LAYOUT_STABLE | SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
            display(label, isReply);
        } else if (reply != isReply && holding) {
            // Even a synchronous return must leave the outward signal visible.
            pendingLabel = label;
        } else if (reply != isReply) {
            display(label, isReply);
        } else if (currentLabel != label) {
            updateText(label);
        }
        ui.removeCallbacks(timeout);
        ui.postDelayed(timeout, QUIET_MS);
    }

    private final Runnable timeout = this::hide;

    private void display(int label, boolean isReply) {
        reply = isReply;
        window.setStatusBarColor(reply ? BLUE : GREEN);
        window.setNavigationBarColor(reply ? BLUE : GREEN);
        pendingLabel = lastReply != reply ? lastLabel : 0;
        holding = true;
        updateText(label);
        ui.postDelayed(() -> {
            holding = false;
            if (pendingLabel != 0) display(pendingLabel, !reply);
        }, HOLD_MS);
    }

    private void updateText(int label) {
        currentLabel = label;
        tablet = "T" + label;
        banner = "EXERCIȚIU   ·   " + tablet + (reply ? "   ←   RĂSPUNS AICI" : "   →   MESAJ AICI");
        setContentDescription(banner);
        invalidate();
    }

    private void brightness(float value) {
        WindowManager.LayoutParams attributes = window.getAttributes();
        attributes.screenBrightness = value;
        window.setAttributes(attributes);
    }

    private void hide() {
        ui.removeCallbacksAndMessages(null);
        controls = false;
        if (!showing) return;
        showing = holding = false;
        pendingLabel = 0;
        window.getDecorView().setSystemUiVisibility(previousFlags);
        window.setStatusBarColor(previousTop);
        window.setNavigationBarColor(previousBottom);
        brightness(previousBrightness);
        setContentDescription(null);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        invalidate();
    }

    void close() {
        active(false);
        closed = true;
        if (getParent() instanceof ViewGroup) ((ViewGroup) getParent()).removeView(this);
    }

    @Override public boolean onTouchEvent(MotionEvent event) {
        if (!showing) return false;
        if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
            hide();
            controls = true;
            ui.postDelayed(() -> controls = false, 6000);
        }
        return true; // Never trigger an obscured control with the same touch.
    }

    private void line(Canvas canvas, String text, float centerY, float size, float width) {
        paint.setTextSize(size);
        float measured = paint.measureText(text);
        if (measured > width) paint.setTextSize(size * width / measured);
        canvas.drawText(text, getWidth() / 2f, centerY - (paint.ascent() + paint.descent()) / 2, paint);
    }

    @Override protected void onDraw(Canvas canvas) {
        if (!showing) return;
        float w = getWidth(), h = getHeight();
        if (h <= 0 || w <= 0) return;
        paint.setColor(reply ? BLUE : GREEN);
        canvas.drawRect(0, 0, w, h, paint);
        paint.setColor(INK);
        line(canvas, "EXERCIȚIU", h * .08f, h * .05f, w * .72f);
        line(canvas, tablet, h * .35f, h * .49f, w * .88f);

        // A broad arrow remains legible from across the room without relying on colour.
        float cx = w / 2, y = h * .63f, r = Math.min(w * .29f, h * .20f);
        float direction = reply ? -1 : 1;
        paint.setStrokeWidth(r * .17f);
        paint.setStrokeCap(Paint.Cap.ROUND);
        float tip = cx + direction * r;
        canvas.drawLine(cx - direction * r, y, tip, y, paint);
        canvas.drawLine(tip, y, tip - direction * r * .34f, y - r * .34f, paint);
        canvas.drawLine(tip, y, tip - direction * r * .34f, y + r * .34f, paint);
        line(canvas, reply ? "RĂSPUNS" : "MESAJ", h * .79f, h * .13f, w * .90f);
        // The V2 navigation bar still covers the last 96 px of the first frame.
        line(canvas, "Atinge pentru comenzi", h * .90f, h * .044f, w * .92f);
    }
}
