package dz.tekhyat.n11;

import android.app.Application;
import android.content.SharedPreferences;
import android.util.Log;

import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;

/**
 * Saves uncaught Java exceptions before Android terminates the app process.
 * MainActivity displays a copyable report on the next launch.
 */
public final class TekhyatApplication extends Application {
    private static final String TAG = "TekhyatCrash";
    private Thread.UncaughtExceptionHandler previousHandler;

    @Override
    public void onCreate() {
        super.onCreate();
        previousHandler = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, error) -> {
            persistCrash(thread, error);
            if (previousHandler != null) {
                previousHandler.uncaughtException(thread, error);
            }
        });
    }

    private void persistCrash(Thread thread, Throwable error) {
        try {
            StringWriter trace = new StringWriter();
            PrintWriter writer = new PrintWriter(trace);
            writer.println("TEKHYAT N11 uncaught Java exception");
            writer.println("Thread: " + thread.getName());
            writer.println("Time: " + System.currentTimeMillis());
            error.printStackTrace(writer);
            writer.flush();

            String report = trace.toString();
            if (report.length() > 48 * 1024) {
                report = report.substring(0, 48 * 1024);
            }
            try (FileOutputStream out = openFileOutput("tekhyat-crash.txt", MODE_PRIVATE)) {
                out.write(report.getBytes(StandardCharsets.UTF_8));
                out.flush();
                out.getFD().sync();
            }

            SharedPreferences prefs = getSharedPreferences("tekhyat-diagnostics", MODE_PRIVATE);
            prefs.edit().putBoolean("pending_java_crash", true).commit();
            Log.e(TAG, "Uncaught exception saved for next launch", error);
        } catch (Throwable persistenceFailure) {
            Log.e(TAG, "Failed to persist crash report", persistenceFailure);
        }
    }
}
