package ro.voost.mesh;

import android.app.Service;
import android.os.Handler;
import android.os.PowerManager;
import android.os.SystemClock;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;

final class T1Recovery {
    static boolean available(android.content.Context context) { return false; }
}

// One line in, all events up to the next idle main queue out. A comma batches callbacks.
public final class ServiceProbe {
    private final ChainService service = new ChainService();

    private void command(String[] args) throws IOException {
        switch (args[0]) {
            case "auto":
                if (!ChainService.configureAuto(service, Integer.parseInt(args[1]), Integer.parseInt(args[2]),
                        args.length == 4 ? ChainService.USB : "")
                        || service.onStartCommand(null, 0, 1) != Service.START_STICKY
                        || !ChainService.running()) throw new AssertionError("Pornire automată eșuată");
                break;
            case "path":
                Central.offer(args[1]);
                break;
            case "start":
                String origin = args.length == 3 ? ChainService.USB : "";
                if (!ChainService.configure(service, Integer.parseInt(args[1]), 3, origin)
                        || service.onStartCommand(null, 0, 1) != Service.START_STICKY
                        || !ChainService.running()) throw new AssertionError("Pornire eșuată");
                break;
            case "stop":
                ChainService.stop(service);
                service.onDestroy();
                if (ChainService.running()) throw new AssertionError("Serviciu încă activ");
                service.getSystemService(PowerManager.class).checkReleased();
                break;
            case "released":
                service.getSystemService(PowerManager.class).checkReleased();
                break;
            case "advance":
                SystemClock.advance(Long.parseLong(args[1]));
                break;
            case "status":
                Central.events.status("ready".equals(args[1]) ? 7 : 0, 0, args[1]);
                break;
            case "signal":
                Central.events.signal(Integer.parseInt(args[1]));
                break;
            case "packet":
                Central.events.packet(Integer.parseInt(args[1]), Integer.parseInt(args[2]), args[3]);
                break;
            case "mask":
                peripheral(args).status(Integer.parseInt(args[2]), args[2].equals("0") ? "listen" : "ready");
                break;
            case "local":
                peripheral(args).status("ready".equals(args[2]) ? 7 : 0, args[2]);
                break;
            case "free":
                peripheral(args).released(Integer.parseInt(args[2]));
                break;
            case "incoming":
                peripheral(args).incoming(Integer.parseInt(args[2]), Frame.data(Integer.parseInt(args[3]), args[4]));
                break;
            case "notify":
                peripheral(args).trace("notify", "notify_0", Frame.data(Integer.parseInt(args[2]), args[3]));
                break;
            default:
                throw new AssertionError(args[0]);
        }
    }

    private static BleRelay.Events peripheral(String[] args) {
        return BleRelay.started.get(Integer.parseInt(args[1]) - 1);
    }

    public static void main(String[] args) throws IOException {
        ServiceProbe probe = new ServiceProbe();
        ChainService.listen(new ChainService.Observer() {
            @Override public void report(boolean enabled, int position, int size, String origin,
                    String lower, String upper, int received, int returned) {
                System.out.println("report " + enabled + " " + position + "/" + size + " "
                        + lower + " " + upper + " " + received + " " + returned);
            }
            @Override public void traffic(int label, boolean reply) {
                System.out.println("light " + label + (reply ? " blue" : " green"));
            }
        });
        BufferedReader input = new BufferedReader(new InputStreamReader(System.in, "UTF-8"));
        String line;
        while ((line = input.readLine()) != null) {
            for (String step : line.split(",")) probe.command(step.split(" "));
            Handler.drain();
            System.out.println(".");
        }
    }
}
