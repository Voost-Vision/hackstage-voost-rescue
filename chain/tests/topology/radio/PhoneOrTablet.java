package sim;

import android.bluetooth.BluetoothDevice;

// The only interface through which the driver reaches a device's app loader.
public interface PhoneOrTablet {
    void start(BluetoothDevice host, int label, boolean echo);
    void send(int port, int slot, String packet);
    void confirmed(int slot, String packet);
    void stop();
}
