package dz.tekhyat.n11;

import android.annotation.SuppressLint;
import android.app.ActivityManager;
import android.app.AlertDialog;
import android.app.ApplicationExitInfo;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Locale;

public final class MainActivity extends android.app.Activity {
    private static final String TAG = "TekhyatMobile";
    private static final String ACCESS_CODE = "ESSS0122"; // Matches the existing offline desktop activation gate.
    private static final String PREF_ACTIVE = "activated";
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String GAME_URL = "https://" + ASSET_HOST + "/assets/game/index.html?phone&aa=0";
    private static final String TELEGRAM_URL = "https://t.me/tekhyatN11";

    private WebView webView;
    private boolean pageLoaded = false;
    private final ArrayDeque<String> recentDiagnostics = new ArrayDeque<>();

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(16, 24, 31));
        getWindow().setNavigationBarColor(Color.rgb(16, 24, 31));
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        applyImmersiveMode();
        recordDiagnostic("APP", "Started on " + Build.MANUFACTURER + " " + Build.MODEL
                + ", Android " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) inspectPreviousProcessExit();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(16, 24, 31));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
        }

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setDatabaseEnabled(true);
        webView.getSettings().setLoadsImagesAutomatically(true);
        webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
        webView.getSettings().setSupportZoom(false);
        webView.getSettings().setBuiltInZoomControls(false);
        webView.getSettings().setDisplayZoomControls(false);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(false);
        webView.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        webView.getSettings().setSupportMultipleWindows(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.getSettings().setSafeBrowsingEnabled(true);
        }

        webView.addJavascriptInterface(new AndroidBridge(), "TekhyatAndroid");
        WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .setDomain(ASSET_HOST)
                .addPathHandler("/assets/", new GameAssetsHandler(getAssets()))
                .build();

        webView.setWebViewClient(new WebViewClientCompat() {
            @Nullable
            @Override
            public WebResourceResponse shouldInterceptRequest(@NonNull WebView view, @NonNull WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!ASSET_HOST.equalsIgnoreCase(uri.getHost())) {
                    return blockedResponse();
                }
                return assetLoader.shouldInterceptRequest(uri);
            }

            @Override
            public boolean shouldOverrideUrlLoading(@NonNull WebView view, @NonNull WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equalsIgnoreCase(uri.getScheme()) && !ASSET_HOST.equalsIgnoreCase(uri.getHost())) {
                    openExternal(uri);
                    return true;
                }
                return !ASSET_HOST.equalsIgnoreCase(uri.getHost());
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                recordDiagnostic("PAGE", "Started: " + url);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                pageLoaded = true;
                recordDiagnostic("PAGE", "Finished: " + url);
            }

            @Override
            public void onReceivedError(@NonNull WebView view, int errorCode,
                                        @NonNull String description, @NonNull String failingUrl) {
                super.onReceivedError(view, errorCode, description, failingUrl);
                recordDiagnostic("LOAD", "code=" + errorCode + " " + description + " " + failingUrl);
            }

            @androidx.annotation.RequiresApi(api = Build.VERSION_CODES.M)
            @Override
            public void onReceivedHttpError(@NonNull WebView view, @NonNull WebResourceRequest request,
                                           @NonNull WebResourceResponse response) {
                super.onReceivedHttpError(view, request, response);
                recordDiagnostic("HTTP", response.getStatusCode() + " " + request.getUrl());
            }

            @androidx.annotation.RequiresApi(api = Build.VERSION_CODES.O)
            @Override
            public boolean onRenderProcessGone(@NonNull WebView view, @NonNull android.webkit.RenderProcessGoneDetail detail) {
                Log.e(TAG, "WebView renderer exited; didCrash=" + detail.didCrash()
                        + ", priorityAtExit=" + detail.rendererPriorityAtExit());
                if (view == webView) {
                    view.stopLoading();
                    view.destroy();
                    webView = null;
                    new AlertDialog.Builder(MainActivity.this)
                            .setTitle("توقف محرك عرض اللعبة")
                            .setMessage(detail.didCrash()
                                    ? "انهار محرك عرض اللعبة أثناء التشغيل. أعد تشغيل التطبيق؛ وإذا تكرر الخطأ انسخ تقرير التشخيص وأرسله للدعم."
                                    : "أوقف النظام محرك عرض اللعبة بسبب ضغط الذاكرة. أعد تشغيل التطبيق وحاول مرة أخرى.")
                            .setCancelable(false)
                            .setNeutralButton("نسخ تقرير التشخيص", (dialog, which) -> copyDiagnosticsToClipboard())
                            .setPositiveButton("إعادة تشغيل", (dialog, which) -> recreate())
                            .setNegativeButton("خروج", (dialog, which) -> finish())
                            .show();
                } else {
                    view.destroy();
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage message) {
                boolean isProblem = message.messageLevel() == ConsoleMessage.MessageLevel.ERROR
                        || message.messageLevel() == ConsoleMessage.MessageLevel.WARNING;
                int priority = message.messageLevel() == ConsoleMessage.MessageLevel.ERROR ? Log.ERROR : Log.DEBUG;
                String line = message.message() + " @ " + message.sourceId() + ":" + message.lineNumber();
                if (isProblem) recordDiagnostic("JS " + message.messageLevel(), line);
                Log.println(priority, TAG, line);
                return true;
            }

            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                super.onProgressChanged(view, newProgress);
            }
        });

        setContentView(webView);
        if (getPreferences(Context.MODE_PRIVATE).getBoolean(PREF_ACTIVE, false)) {
            loadGame();
        } else {
            showActivationDialog();
        }
        new Handler(Looper.getMainLooper()).postDelayed(this::showPreviousCrashNotice, 900);
    }

    private void loadGame() {
        pageLoaded = false;
        webView.loadUrl(GAME_URL);
    }

    private void showActivationDialog() {
        final EditText input = new EditText(this);
        input.setSingleLine(true);
        input.setHint("رمز التفعيل");
        input.setTextColor(Color.WHITE);
        input.setHintTextColor(0xFF9AA6AF);
        input.setAllCaps(true);
        input.setPadding(36, 24, 36, 24);

        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.VERTICAL);
        container.setPadding(44, 12, 44, 4);
        TextView message = new TextView(this);
        message.setText("أدخل رمز التفعيل الذي تستخدمه في نسخة TEKHYAT N11.");
        message.setTextColor(Color.WHITE);
        message.setPadding(0, 4, 0, 14);
        container.addView(message);
        container.addView(input);

        AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle("TEKHYAT N11")
                .setView(container)
                .setCancelable(false)
                .setPositiveButton("تفعيل", null)
                .setNegativeButton("خروج", (d, which) -> finish())
                .create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String entered = normalize(input.getText().toString());
            if (ACCESS_CODE.equals(entered)) {
                getPreferences(Context.MODE_PRIVATE).edit().putBoolean(PREF_ACTIVE, true).apply();
                dialog.dismiss();
                loadGame();
            } else {
                input.setError("رمز التفعيل غير صحيح");
            }
        }));
        dialog.show();
        dialog.getWindow().setBackgroundDrawableResource(android.R.color.background_dark);
    }

    private static String normalize(String value) {
        return value == null ? "" : value.toUpperCase(Locale.ROOT).replaceAll("[\\s-]", "");
    }

    private void applyImmersiveMode() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            window.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersiveMode();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && pageLoaded) {
            new AlertDialog.Builder(this)
                    .setTitle("الخروج من TEKHYAT N11؟")
                    .setMessage("هل تريد إغلاق اللعبة؟")
                    .setNegativeButton("متابعة اللعب", (dialog, which) -> dialog.dismiss())
                    .setPositiveButton("خروج", (dialog, which) -> finish())
                    .show();
        } else {
            super.onBackPressed();
        }
    }

    private void recordDiagnostic(String source, String message) {
        String safe = message == null ? "(no details)" : message.replace('\n', ' ').replace('\r', ' ');
        if (safe.length() > 1200) safe = safe.substring(0, 1200);
        String entry = System.currentTimeMillis() + " [" + source + "] " + safe;
        synchronized (recentDiagnostics) {
            while (recentDiagnostics.size() >= 80) recentDiagnostics.removeFirst();
            recentDiagnostics.addLast(entry);
        }
        try {
            File logFile = getFileStreamPath("tekhyat-diagnostics.log");
            if (logFile.exists() && logFile.length() > 256 * 1024) logFile.delete();
            try (FileOutputStream out = openFileOutput("tekhyat-diagnostics.log", MODE_APPEND)) {
                out.write((entry + "\n").getBytes(StandardCharsets.UTF_8));
                out.flush();
            }
        } catch (IOException error) {
            Log.w(TAG, "Could not persist diagnostic event", error);
        }
        Log.println("JS".equals(source) || source.startsWith("JS ") || "HTTP".equals(source)
                ? Log.WARN : Log.INFO, TAG, entry);
    }

    @androidx.annotation.RequiresApi(api = Build.VERSION_CODES.R)
    private void inspectPreviousProcessExit() {
        try {
            ActivityManager manager = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
            if (manager == null) return;
            List<ApplicationExitInfo> exits = manager.getHistoricalProcessExitReasons(getPackageName(), 0, 5);
            if (exits == null || exits.isEmpty()) return;
            ApplicationExitInfo latest = exits.get(0);
            long timestamp = latest.getTimestamp();
            android.content.SharedPreferences prefs = getSharedPreferences("tekhyat-diagnostics", MODE_PRIVATE);
            long seen = prefs.getLong("last_exit_timestamp", 0L);
            if (timestamp <= seen) return;
            prefs.edit().putLong("last_exit_timestamp", timestamp).apply();

            int reason = latest.getReason();
            String detail = "Previous process exit: reason=" + exitReasonName(reason)
                    + ", status=" + latest.getStatus()
                    + ", importance=" + latest.getImportance()
                    + ", process=" + latest.getProcessName()
                    + ", description=" + latest.getDescription();
            recordDiagnostic("PROCESS_EXIT", detail);
            if (reason != ApplicationExitInfo.REASON_EXIT_SELF
                    && reason != ApplicationExitInfo.REASON_USER_REQUESTED
                    && reason != ApplicationExitInfo.REASON_PACKAGE_STATE_CHANGE) {
                prefs.edit().putBoolean("pending_abnormal_exit", true)
                        .putString("previous_exit_detail", detail).apply();
            }
        } catch (RuntimeException error) {
            recordDiagnostic("EXIT_INFO_ERROR", error.toString());
        }
    }

    private static String exitReasonName(int reason) {
        if (reason == ApplicationExitInfo.REASON_LOW_MEMORY) return "LOW_MEMORY";
        if (reason == ApplicationExitInfo.REASON_CRASH) return "JAVA_CRASH";
        if (reason == ApplicationExitInfo.REASON_CRASH_NATIVE) return "NATIVE_CRASH";
        if (reason == ApplicationExitInfo.REASON_ANR) return "ANR";
        if (reason == ApplicationExitInfo.REASON_INITIALIZATION_FAILURE) return "INITIALIZATION_FAILURE";
        if (reason == ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE) return "EXCESSIVE_RESOURCE_USAGE";
        if (reason == ApplicationExitInfo.REASON_DEPENDENCY_DIED) return "DEPENDENCY_DIED";
        if (reason == ApplicationExitInfo.REASON_SIGNALED) return "SIGNALED";
        if (reason == ApplicationExitInfo.REASON_EXIT_SELF) return "EXIT_SELF";
        if (reason == ApplicationExitInfo.REASON_USER_REQUESTED) return "USER_REQUESTED";
        if (reason == ApplicationExitInfo.REASON_PACKAGE_STATE_CHANGE) return "PACKAGE_STATE_CHANGE";
        return "OTHER(" + reason + ")";
    }

    private void showPreviousCrashNotice() {
        android.content.SharedPreferences prefs = getSharedPreferences("tekhyat-diagnostics", MODE_PRIVATE);
        boolean pendingJavaCrash = prefs.getBoolean("pending_java_crash", false);
        boolean pendingExit = prefs.getBoolean("pending_abnormal_exit", false);
        if (!pendingJavaCrash && !pendingExit) return;

        String detail = prefs.getString("previous_exit_detail", "");
        String message = pendingJavaCrash
                ? "تم تسجيل استثناء داخل التطبيق. اضغط «نسخ تقرير الأعطال» لإرسال السبب التقني."
                : "رصد Android أن العملية السابقة توقفت بشكل غير طبيعي. " + detail;
        prefs.edit().putBoolean("pending_java_crash", false)
                .putBoolean("pending_abnormal_exit", false).apply();

        new AlertDialog.Builder(this)
                .setTitle("تم رصد إغلاق غير طبيعي في المرة السابقة")
                .setMessage(message)
                .setPositiveButton("نسخ تقرير الأعطال", (dialog, which) -> copyDiagnosticsToClipboard())
                .setNegativeButton("متابعة", (dialog, which) -> dialog.dismiss())
                .setCancelable(false)
                .show();
    }

    private String readTextFile(String name) {
        try (FileInputStream input = openFileInput(name);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int count;
            while ((count = input.read(buffer)) > 0) output.write(buffer, 0, count);
            return output.toString("UTF-8");
        } catch (IOException ignored) {
            return "";
        }
    }

    private String buildDiagnosticReport() {
        StringBuilder report = new StringBuilder();
        report.append("TEKHYAT N11 diagnostic report\n");
        report.append("App version: ").append(BuildConfig.VERSION_NAME).append('\n');
        report.append("Manufacturer: ").append(Build.MANUFACTURER).append('\n');
        report.append("Model: ").append(Build.MODEL).append('\n');
        report.append("Android: ").append(Build.VERSION.RELEASE).append(" (API ")
                .append(Build.VERSION.SDK_INT).append(")\n");
        report.append("ABIs: ");
        for (int i = 0; i < Build.SUPPORTED_ABIS.length; i++) {
            if (i > 0) report.append(", ");
            report.append(Build.SUPPORTED_ABIS[i]);
        }
        report.append('\n');
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            android.content.pm.PackageInfo webViewPackage = WebView.getCurrentWebViewPackage();
            if (webViewPackage != null) {
                report.append("WebView: ").append(webViewPackage.packageName).append(" ")
                        .append(webViewPackage.versionName).append('\n');
            }
        }
        report.append("\nPersisted Java crash (if any):\n");
        String crash = readTextFile("tekhyat-crash.txt");
        report.append(crash.isEmpty() ? "No Java uncaught exception recorded.\n" : crash).append('\n');
        report.append("\nPersisted event log:\n");
        String persisted = readTextFile("tekhyat-diagnostics.log");
        report.append(persisted.isEmpty() ? "No persistent events recorded.\n" : persisted).append('\n');
        report.append("\nRecent in-memory events:\n");
        synchronized (recentDiagnostics) {
            for (String entry : recentDiagnostics) report.append(entry).append('\n');
        }
        return report.toString();
    }

    private void copyDiagnosticsToClipboard() {
        ClipboardManager clipboard = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
        if (clipboard == null) {
            Toast.makeText(this, "تعذر فتح الحافظة", Toast.LENGTH_SHORT).show();
            return;
        }
        clipboard.setPrimaryClip(ClipData.newPlainText("TEKHYAT N11 diagnostics", buildDiagnosticReport()));
        Toast.makeText(this, "تم نسخ تقرير التشخيص", Toast.LENGTH_LONG).show();
    }

    private WebResourceResponse blockedResponse() {
        return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", null,
                new ByteArrayInputStream(new byte[0]));
    }

    private void openExternal(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            startActivity(intent);
        } catch (ActivityNotFoundException error) {
            Toast.makeText(this, "لا يوجد تطبيق لفتح هذا الرابط", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        recordDiagnostic("MEMORY", "Android onTrimMemory level=" + level);
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyImmersiveMode();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.loadUrl("about:blank");
            webView.removeJavascriptInterface("TekhyatAndroid");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    public final class AndroidBridge {
        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(MainActivity.this::finish);
        }

        @JavascriptInterface
        public void copyText(String text) {
            runOnUiThread(() -> {
                ClipboardManager clipboard = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                if (clipboard != null) clipboard.setPrimaryClip(ClipData.newPlainText("TEKHYAT N11", text == null ? "" : text));
            });
        }

        @JavascriptInterface
        public void openTelegram() {
            runOnUiThread(() -> openExternal(Uri.parse(TELEGRAM_URL)));
        }

        @JavascriptInterface
        public void logError(String message) {
            recordDiagnostic("JS", message);
        }

        @JavascriptInterface
        public void copyDiagnostics() {
            runOnUiThread(MainActivity.this::copyDiagnosticsToClipboard);
        }
    }

    private static final class GameAssetsHandler implements WebViewAssetLoader.PathHandler {
        private final android.content.res.AssetManager assets;

        GameAssetsHandler(android.content.res.AssetManager assets) {
            this.assets = assets;
        }

        @Nullable
        @Override
        public WebResourceResponse handle(@NonNull String path) {
            String clean = path == null ? "" : path.replace('\\', '/');
            if (clean.startsWith("/") || clean.contains("..") || clean.trim().isEmpty()) return null;
            try {
                if ("game/index.html".equals(clean)) {
                    byte[] html = readAll(assets.open(clean));
                    String source = new String(html, StandardCharsets.UTF_8);
                    String mobileScript = "<script src=\"../mobile-bridge.js\"></script>\n";
                    if (!source.contains("</body>")) {
                        throw new IOException("Game HTML has no closing body tag; cannot initialize Android WebGL bridge safely");
                    }
                    // Run after the game canvas exists, but before deferred module scripts execute.
                    source = source.replace("</body>", mobileScript + "</body>");
                    String csp = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'\">";
                    source = source.replace("<head>", "<head>\n" + csp);
                    return new WebResourceResponse("text/html", "UTF-8", 200, "OK", headers(), new ByteArrayInputStream(source.getBytes(StandardCharsets.UTF_8)));
                }
                String assetPath = clean; // The PathHandler path already includes the game/ prefix.
                InputStream stream = assets.open(assetPath, android.content.res.AssetManager.ACCESS_STREAMING);
                return new WebResourceResponse(mimeType(clean), encoding(clean), 200, "OK", headers(), stream);
            } catch (IOException error) {
                Log.w(TAG, "Asset not found: " + clean, error);
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", headers(), new ByteArrayInputStream(new byte[0]));
            }
        }

        private static byte[] readAll(InputStream input) throws IOException {
            try (InputStream in = input; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[16 * 1024];
                int count;
                while ((count = in.read(buffer)) >= 0) out.write(buffer, 0, count);
                return out.toByteArray();
            }
        }

        private static java.util.Map<String, String> headers() {
            java.util.Map<String, String> result = new java.util.HashMap<>();
            result.put("Cache-Control", "no-cache");
            result.put("X-Content-Type-Options", "nosniff");
            return result;
        }

        private static String encoding(String name) {
            return name.endsWith(".html") || name.endsWith(".js") || name.endsWith(".mjs") || name.endsWith(".css") || name.endsWith(".json") ? "UTF-8" : null;
        }

        private static String mimeType(String name) {
            String lower = name.toLowerCase(Locale.ROOT);
            if (lower.endsWith(".html")) return "text/html";
            if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript";
            if (lower.endsWith(".css")) return "text/css";
            if (lower.endsWith(".json")) return "application/json";
            if (lower.endsWith(".wasm")) return "application/wasm";
            if (lower.endsWith(".flac")) return "audio/flac";
            if (lower.endsWith(".woff2")) return "font/woff2";
            if (lower.endsWith(".woff")) return "font/woff";
            if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
            if (lower.endsWith(".png")) return "image/png";
            if (lower.endsWith(".webp")) return "image/webp";
            if (lower.endsWith(".glb")) return "model/gltf-binary";
            if (lower.endsWith(".svg")) return "image/svg+xml";
            return "application/octet-stream";
        }
    }
}
