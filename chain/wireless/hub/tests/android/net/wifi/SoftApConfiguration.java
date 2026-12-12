package android.net.wifi;

public final class SoftApConfiguration {
    public static final int SECURITY_TYPE_OPEN = 0;
    public static final int SECURITY_TYPE_WPA2_PSK = 1;
    public static final int SECURITY_TYPE_WPA3_SAE_TRANSITION = 2;
    public static final int SECURITY_TYPE_WPA3_SAE = 3;
    private final int type;

    public SoftApConfiguration(int type) {
        this.type = type;
    }

    public int getSecurityType() {
        return type;
    }
}
