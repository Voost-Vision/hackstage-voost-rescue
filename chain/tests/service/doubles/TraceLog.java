package ro.voost.mesh;

import android.content.Context;

final class TraceLog {
    TraceLog(Context context, int position, int size, String mode) {}
    void record(String side, String event, String code, int port, Frame frame) {
        System.out.println("log " + side + " " + event + " " + code);
    }
}
