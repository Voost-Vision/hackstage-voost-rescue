package ro.voost.lab.route;

import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.ContextWrapper;
import android.content.Intent;
import android.os.Binder;
import android.os.Build;
import android.widget.Button;
import java.util.Arrays;
import static android.content.Context.*;
import static android.content.ContextWrapper.*;

// The screen is a label/selection model. Radio, controller, service and Activity are the APK sources.
final class LabScreen {
    static void show(MainActivity activity, android.view.View content) {}
}

public final class LifecycleProbe {
    private static final String PLAN = "fixed:1:2:high";
    private static final Control control = new Control();

    static String call(String method, String argument) {
        return control.call(method, argument, null).get("route");
    }

    static MainActivity open() {
        MainActivity activity = new MainActivity();
        activity.onCreate(null);
        activity.onResume();
        return activity;
    }

    static void leave(MainActivity activity) {
        activity.onPause();
        activity.onStop();
        assert Control.foreground == null && Control.waiting == null;
    }

    static void tap(MainActivity activity) {
        ((Button)activity.labels.get(activity.labels.size() - 1)).performClick();
    }

    static Intent dequeue() {
        Intent result = request;
        assert result != null;
        request = null;
        return result;
    }

    static RelayService deliver(Intent i) {
        RelayService service = new RelayService();
        assert service.onStartCommand(i, 0, 1) == Service.START_NOT_STICKY;
        return service;
    }

    static void stopped(RelayService service) {
        assert "STOPPED".equals(call("status", null));
        assert RelayService.current() == null && request == null && !power.held && listener == null;
        if (service != null) assert service.notice == null;
    }

    private static void negative(MainActivity activity) {
        Binder.uid = 10001;
        for (String method : new String[]{"start", "status", "stop"}) {
            try {
                call(method, PLAN);
                throw new AssertionError("Acces în afara shell-ului");
            } catch (SecurityException expected) {}
        }
        Binder.uid = 2000;
        assert call("start", "fixed:1:2:x").equals("BAD_PLAN");
        assert call("resume", PLAN).equals("BAD_COMMAND");
        guard.locked = true;
        assert call("start", PLAN).equals("NO_UI");
        guard.locked = false;
        power.interactive = false;
        assert call("start", PLAN).equals("NO_UI");
        power.interactive = true;
        leave(activity);
        assert call("start", PLAN).equals("NO_UI");
        activity.onResume();
        notices.enabled = false;
        assert call("start", PLAN).equals("NOTIFICATIONS");
        notices.enabled = true;
        if (Build.VERSION.SDK_INT >= 26) {
            notices.blocked = true;
            assert call("start", PLAN).equals("NOTIFICATIONS");
            notices.blocked = false;
        }
        host.manager.getAdapter().enabled = false;
        assert call("start", PLAN).equals("BLUETOOTH") && !host.manager.getAdapter().enabled;
        host.manager.getAdapter().enabled = true;
        refuseStart = true;
        assert call("start", PLAN).equals("FAILED");
        refuseStart = false;
        stopped(null);

        for (String permission : Build.VERSION.SDK_INT >= 33
                ? new String[]{"connect", "advertise", "scan", "post"} : new String[]{"fine"}) {
            denied.add(permission);
            assert call("start", PLAN).equals("PERMISSION");
            assert Arrays.equals(activity.asked, new String[]{permission});
            activity.onPause();
            assert call("status", null).equals("PERMISSION");
            activity.onRequestPermissionsResult(1, activity.asked, new int[]{-1});
            activity.onResume();
            denied.clear();
            stopped(null);
        }
        denied.addAll(Arrays.asList("connect", "advertise", "scan", "fine", "post"));
        String[] end = RelayService.missing(activity, Plan.parse("end:2:2"));
        assert Arrays.equals(end, Build.VERSION.SDK_INT >= 33
                ? new String[]{"post", "connect", "advertise"} : new String[0]);
        for (int reason = 0; reason < 3; reason++) {
            assert call("start", PLAN).equals("PERMISSION");
            activity.onPause();
            if (reason == 0) assert call("stop", null).equals("STOPPED");
            if (reason == 1) activity.onStop();
            if (reason == 2) guard.locked = true;
            denied.clear();
            activity.onRequestPermissionsResult(1, activity.asked, new int[activity.asked.length]);
            activity.onResume();
            guard.locked = false;
            stopped(null);
            denied.add(Build.VERSION.SDK_INT >= 33 ? "post" : "fine");
        }

        // A grant before onResume is applied once, and stop invalidates an undelivered start.
        assert call("start", PLAN).equals("PERMISSION");
        activity.onPause();
        denied.clear();
        activity.onRequestPermissionsResult(1, activity.asked, new int[]{0});
        assert request == null;
        activity.onResume();
        assert call("status", null).equals("STARTING");
        Intent old = dequeue();
        assert call("stop", null).equals("STOPPED");
        stopped(deliver(old));
        stopped(deliver(null));
        assert call("start", PLAN).equals("STARTED");
        guard.locked = true;
        stopped(deliver(dequeue()));
        guard.locked = false;
        assert call("start", PLAN).equals("STARTED");
        notices.enabled = false;
        stopped(deliver(dequeue()));
        notices.enabled = true;
        assert call("start", PLAN).equals("STARTED");
        RelayService rejected = new RelayService();
        rejected.reject = true;
        assert rejected.onStartCommand(dequeue(), 0, 1) == Service.START_NOT_STICKY;
        assert rejected.stopped;
        stopped(rejected);
    }

    public static void main(String[] args) throws Exception {
        Build.VERSION.SDK_INT = Integer.parseInt(args[0]);
        host = new RouteTest();
        MainActivity activity = open();
        negative(activity);
        activity.spinners.get(1).setSelection(1);
        tap(activity);
        Intent original = dequeue();
        RelayService first = deliver(original);
        assert RelayService.current().plan.end && power.held;
        PendingIntent oldStop = first.notice.stop;
        tap(activity);
        assert first.stopped && oldStop.cancelled;
        stopped(first);
        first.onDestroy();
        tap(activity);
        RelayService second = deliver(dequeue());
        oldStop.send();
        assert RelayService.current() != null && power.held;
        leave(activity);
        second.onDestroy();
        stopped(second);
        stopped(deliver(original));
        leave(open());
        stopped(null);
        System.out.println("OK · API " + args[0] + " simulat · acces, refuz, anulare, repornire explicită, distrugere și revenire");
    }
}
