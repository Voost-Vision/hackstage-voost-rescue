package android.util;

/** JVM replacement for the exact URL-safe, unpadded flavor available to Android 7.1. */
public final class Base64 {
    public static final int NO_PADDING=1, NO_WRAP=2, URL_SAFE=8;
    public static String encodeToString(byte[] data, int flags) {
        if (flags != 11) throw new AssertionError();
        return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(data);
    }
    public static byte[] decode(String text, int flags) {
        if (flags != 11) throw new AssertionError();
        return java.util.Base64.getUrlDecoder().decode(text);
    }
}
