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
    private static final int HOLD_MS = 700, QUIET_MS = 2400, LARGE_MS = 3600;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Window window;
    private final float density;
    private boolean active, closed, showing, large, reply, holding, lastReply;
    private int currentLabel, pendingLabel, lastLabel;
    private float previousBrightness;
    private String tablet, banner;

    SignalScreen(Activity activity) {
        super(activity);
        window = activity.getWindow();
        density = getResources().getDisplayMetrics().density;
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
            showing = large = true;
            setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);
            previousBrightness = window.getAttributes().screenBrightness;
            brightness(WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_FULL);
            ui.postDelayed(this::compact, LARGE_MS);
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

    private void compact() {
        if (!large) return;
        large = false;
        brightness(previousBrightness);
        invalidate();
    }

    private void hide() {
        ui.removeCallbacksAndMessages(null);
        showing = holding = false;
        pendingLabel = 0;
        compact();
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
        if (event.getActionMasked() == MotionEvent.ACTION_DOWN) compact();
        return false; // The original controls still receive the gesture.
    }

    private void line(Canvas canvas, String text, float centerY, float size, float width) {
        paint.setTextSize(size);
        float measured = paint.measureText(text);
        if (measured > width) paint.setTextSize(size * width / measured);
        canvas.drawText(text, getWidth() / 2f, centerY - (paint.ascent() + paint.descent()) / 2, paint);
    }

    @Override protected void onDraw(Canvas canvas) {
        if (!showing) return;
        float w = getWidth(), h = getHeight() - 68 * density; // Leave the stop button exposed.
        boolean full = large && h > 180 * density;
        if (!full) h = Math.min(getHeight(), 46 * density);
        paint.setColor(reply ? BLUE : GREEN);
        canvas.drawRect(0, 0, w, h, paint);
        paint.setColor(INK);
        if (!full) {
            line(canvas, banner, h / 2, h * .42f, w * .94f);
            return;
        }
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
        line(canvas, reply ? "RĂSPUNS" : "MESAJ", h * .81f, h * .135f, w * .90f);
        line(canvas, "Primit integral pe acest POS", h * .94f, h * .049f, w * .92f);
    }
}
