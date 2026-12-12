package android.graphics;

import java.awt.geom.Rectangle2D;
import java.util.ArrayList;
import java.util.List;

// Record visible ink in draw order. AWT approximates text metrics for the offline check.
public class Canvas {
    public final List<String> words = new ArrayList<>();
    public int background, ink, lines;
    public float width, height, direction, labelWidth;
    private double bottom;

    public void drawRect(float left, float top, float right, float base, Paint paint) {
        assert left == 0 && top == 0 && background == 0;
        width = right;
        height = base;
        background = paint.color;
    }

    public void drawText(String text, float x, float y, Paint paint) {
        Rectangle2D box = paint.font.createGlyphVector(paint.context, text).getVisualBounds();
        float length = paint.measureText(text);
        double start = x - length / 2;
        assert start + box.getMinX() >= 0 && start + box.getMaxX() <= width : text;
        assert y + box.getMinY() > bottom && y + box.getMaxY() <= height : text;
        bottom = y + box.getMaxY();
        if (width == 720 && height == 1440) assert bottom < height - 96 : text;
        if (words.size() == 1) labelWidth = length;
        words.add(text);
        ink = paint.color;
    }

    public void drawLine(float x, float y, float toX, float toY, Paint paint) {
        float pad = paint.stroke / 2;
        if (lines++ == 0) {
            direction = toX - x;
            assert y - pad > bottom;
        }
        assert Math.min(x, toX) >= pad && Math.max(x, toX) <= width - pad;
        bottom = Math.max(bottom, Math.max(y, toY) + pad);
        assert bottom <= height;
    }
}
