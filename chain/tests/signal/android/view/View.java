package android.view;

import android.app.Activity;
import android.graphics.Canvas;

public class View {
    public static final int IMPORTANT_FOR_ACCESSIBILITY_YES = 1, IMPORTANT_FOR_ACCESSIBILITY_NO = 2;
    public static final int SYSTEM_UI_FLAG_FULLSCREEN = 4, SYSTEM_UI_FLAG_HIDE_NAVIGATION = 2,
            SYSTEM_UI_FLAG_IMMERSIVE_STICKY = 4096, SYSTEM_UI_FLAG_LAYOUT_STABLE = 256,
            SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION = 512, SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN = 1024;
    private int visibility = 16;
    public void setSystemUiVisibility(int flags) { visibility = flags; }
    public int getSystemUiVisibility() { return visibility; }
    public static final class Resources {
        public final float density = 2;
        public Resources getDisplayMetrics() { return this; }
    }
    ViewGroup parent;
    public int width = 720, height = 1296;
    public boolean awake;
    public CharSequence description;
    public View(Activity activity) {}
    public Resources getResources() { return new Resources(); }
    public Object getParent() { return parent; }
    public int getWidth() { return width; }
    public int getHeight() { return height; }
    public void setKeepScreenOn(boolean value) { awake = value; }
    public void setFocusable(boolean value) { assert !value; }
    public void setClickable(boolean value) { assert !value; }
    public void setContentDescription(CharSequence text) { description = text; }
    public void setImportantForAccessibility(int value) {}
    public void invalidate() {}
    public boolean onTouchEvent(MotionEvent event) { return false; }
    protected void onDraw(Canvas canvas) {}
}
