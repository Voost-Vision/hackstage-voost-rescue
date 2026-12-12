package android.text;

public final class TextUtils {
    public static String join(CharSequence delimiter, Iterable<? extends CharSequence> values) {
        return String.join(delimiter, values);
    }
}
