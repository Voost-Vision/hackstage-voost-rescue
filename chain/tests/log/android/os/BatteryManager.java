package android.os;

public final class BatteryManager {
    public static final int BATTERY_PROPERTY_CAPACITY = 4;

    public int getIntProperty(int property) {
        if (property != BATTERY_PROPERTY_CAPACITY) throw new AssertionError("Proprietate necunoscută");
        return 73;
    }
}
