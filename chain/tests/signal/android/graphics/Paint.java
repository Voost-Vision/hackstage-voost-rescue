package android.graphics;

import java.awt.Font;
import java.awt.font.FontRenderContext;

public final class Paint {
    public static final int ANTI_ALIAS_FLAG = 1;
    public enum Align { CENTER }
    public enum Cap { ROUND }
    final FontRenderContext context = new FontRenderContext(null, true, true);
    Font font = new Font(Font.SANS_SERIF, Font.BOLD, 1);
    int color;
    float stroke;
    public Paint(int flags) {}
    public void setTypeface(Typeface face) {}
    public void setTextAlign(Align align) { assert align == Align.CENTER; }
    public void setStrokeCap(Cap cap) {}
    public void setStrokeWidth(float value) { stroke = value; }
    public void setColor(int value) { color = value; }
    public void setTextSize(float size) { font = font.deriveFont(size); }
    public float measureText(String text) { return (float) font.getStringBounds(text, context).getWidth(); }
    public float ascent() { return -font.getLineMetrics("T", context).getAscent(); }
    public float descent() { return font.getLineMetrics("T", context).getDescent(); }
}
