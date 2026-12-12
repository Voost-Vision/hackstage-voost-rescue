package ro.voost.hub;

import android.content.Context;
import android.net.wifi.SoftApConfiguration;
import java.io.IOException;

final class HubServer {
    static boolean active, failStart, failState, failStop;
    static int starts, checks, stops;
    static String nodes;
    static Context expected;

    static void prepare(Context context) throws IOException {
        if (context != expected) throw new AssertionError();
    }

    static void reset(Context context) {
        expected = context;
        starts = checks = stops = 0;
        active = failStart = failState = failStop = false;
        nodes = "";
    }

    static void start(Context context, SoftApConfiguration ap) throws IOException {
        if (context != expected || ap == null || active) throw new AssertionError();
        starts++;
        if (failStart) throw new IOException("detaliu intern");
        active = true;
    }

    static boolean alive() {
        checks++;
        return active;
    }

    static String state(int node) {
        if (!active || checks == 0) throw new AssertionError();
        if (failState) throw new IllegalStateException("detaliu intern");
        nodes += node;
        return new String[]{"în așteptare", "conectată", "fără date"}[node - 1];
    }

    static void stop() {
        stops++;
        active = false;
        if (failStop) throw new IllegalStateException("detaliu intern");
    }
}
