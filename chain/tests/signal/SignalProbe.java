package ro.voost.mesh;

import android.app.Activity;
import android.graphics.Canvas;
import android.os.Handler;
import android.view.MotionEvent;
import android.view.Window;
import java.util.Arrays;

public final class SignalProbe {
    private final Activity host = new Activity();
    private final Window window = host.getWindow();
    private final SignalScreen screen = new SignalScreen(host);

    private Canvas frame() {
        Canvas canvas = new Canvas();
        screen.onDraw(canvas);
        return canvas;
    }

    private void idle(float brightness) {
        assert Handler.size() == 0;
        assert frame().background == 0;
        assert screen.description == null;
        assert window.getAttributes().screenBrightness == brightness;
        assert window.getDecorView().getSystemUiVisibility() == 16;
        assert window.getStatusBarColor() == 7 && window.getNavigationBarColor() == 9;
    }

    private static double channel(int value) {
        double x = (value & 255) / 255.0;
        return x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4);
    }

    private static double luminance(int color) {
        return .2126 * channel(color >> 16) + .7152 * channel(color >> 8) + .0722 * channel(color);
    }

    private void check(int label, boolean reply) {
        Canvas c = frame();
        int red = c.background >> 16 & 255, green = c.background >> 8 & 255, blue = c.background & 255;
        assert c.background >>> 24 == 255;
        assert reply ? blue == 255 && blue > green : green == 255 && green > blue;
        assert red < 128 && (luminance(c.background) + .05) / (luminance(c.ink) + .05) >= 7;
        assert c.width == screen.width;
        String tablet = "T" + label, kind = reply ? "RĂSPUNS" : "MESAJ";
        String banner = screen.description.toString();
        assert banner.contains("EXERCIȚIU") && banner.contains(tablet) && banner.contains(kind);
        assert window.getAttributes().screenBrightness == 1;
        assert c.words.equals(Arrays.asList("EXERCIȚIU", tablet, kind, "Atinge pentru comenzi"));
        assert c.lines == 3 && (reply ? c.direction < 0 : c.direction > 0);
        assert c.height == screen.height;
        assert window.getStatusBarColor() == c.background && window.getNavigationBarColor() == c.background;
        assert window.getDecorView().getSystemUiVisibility() == (16 | 4 | 2 | 4096 | 256 | 512 | 1024);
        if (screen.width == 720) assert c.labelWidth >= screen.width * .75f;
    }

    private void directions() {
        screen.show(1, false);
        idle(-1f);
        screen.active(true);
        screen.active(true);
        assert screen.awake && screen.getParent() != null;
        screen.show(0, true);
        screen.show(4, false);
        idle(-1f);
        assert window.writes == 0;
        for (int label = 1; label <= 3; label++) {
            screen.show(label, false);
            screen.show(label, true);
            check(label, false);
            Handler.advance(699);
            check(label, false);
            Handler.advance(1);
            check(label, true);
            Handler.advance(3299);
            check(label, true);
            Handler.advance(1);
            idle(-1f);
            assert screen.awake;
        }
        assert window.writes == 6;
        screen.close();
        assert !screen.awake && screen.getParent() == null;
    }

    private void burst() {
        window.getAttributes().screenBrightness = .37f;
        screen.active(true);
        screen.show(3, false);
        screen.show(3, true);
        screen.show(3, false);
        Handler.advance(700);
        check(3, true);
        Handler.advance(700);
        check(3, false);
        for (int i = 0; i < 12000; i++) {
            screen.show(3, false);
            assert Handler.size() <= 3;
            Handler.advance(10);
        }
        check(3, false);
        assert screen.awake && window.getAttributes().screenBrightness == 1;
        screen.show(3, true);
        check(3, true);
        Handler.advance(4000);
        idle(.37f);
        assert window.writes == 2;
        screen.close();
    }

    private void interaction() {
        window.getAttributes().screenBrightness = .6f;
        screen.active(true);
        screen.show(1, true);
        check(1, true);
        assert screen.onTouchEvent(new MotionEvent());
        assert frame().background == 0 && screen.description == null;
        assert window.getAttributes().screenBrightness == .6f;
        Handler.advance(5999);
        screen.show(1, false);
        assert frame().background == 0;
        Handler.advance(1);
        idle(.6f);
        screen.show(1, false);
        check(1, false);
        screen.active(false);
        screen.active(false);
        screen.show(1, true);
        idle(.6f);
        assert !screen.awake;
        window.getAttributes().screenBrightness = .25f;
        screen.active(true);
        screen.show(2, false);
        Handler.advance(900);
        check(2, false);
        screen.close();
        screen.close();
        screen.active(true);
        screen.show(1, true);
        Handler.advance(5000);
        idle(.25f);
        assert !screen.awake && screen.getParent() == null;
    }

    private void alternating() {
        screen.active(true);
        for (int i = 0; i < 2100; i++) {
            screen.show(2, (i & 1) != 0);
            assert Handler.size() <= 3;
            check(2, (i / 14 & 1) != 0);
            Handler.advance(50);
        }
        // The last green held back by the final blue interval still has 700 ms.
        check(2, false);
        Handler.advance(700);
        check(2, true);
        Handler.advance(3249);
        check(2, true);
        Handler.advance(1);
        idle(-1f);
        screen.close();
    }

    private void sizes() {
        screen.active(true);
        screen.show(2, false);
        for (int[] size : new int[][] {{720, 1440}, {720, 1296}, {1344, 672}, {640, 960}}) {
            screen.width = size[0];
            screen.height = size[1];
            check(2, false);
        }
        screen.height = 440;
        check(2, false);
        screen.close();
        idle(-1f);
    }

    public static void main(String[] args) {
        if (!SignalProbe.class.desiredAssertionStatus()) throw new IllegalStateException("Use -ea");
        new SignalProbe().directions();
        new SignalProbe().burst();
        new SignalProbe().alternating();
        new SignalProbe().interaction();
        new SignalProbe().sizes();
        System.out.println("OK · T1–T3, retur imediat, rafală, atingere, dezactivare, închidere și dimensiuni simulate");
    }
}
