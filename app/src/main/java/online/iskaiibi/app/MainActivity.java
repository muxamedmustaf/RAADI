package online.iskaiibi.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.res.Configuration;
import android.content.pm.PackageInfo;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {

    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;

    private FrameLayout rootLayout;
    private SplashView splashView;

    private static final String WEBSITE_URL =
            "https://iskaiibi.online";

    private static final String UPDATE_JSON_URL =
            "https://raw.githubusercontent.com/muxamedmustaf/RAADI/android-app/update.json";

    private static final String FILE_PROVIDER_AUTHORITY =
            "online.iskaiibi.app.provider";

    private static final int FILE_CHOOSER_REQUEST = 100;

    private final ExecutorService executor =
            Executors.newSingleThreadExecutor();

    private File pendingInstallFile;
    private boolean waitingForInstallPermission = false;
    private boolean updateDownloadRunning = false;

    private boolean splashFinished = false;

    private boolean openWhatsApp(String url) {

        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme();
        String host = uri.getHost();

        boolean isWhatsApp =
                "whatsapp".equalsIgnoreCase(scheme) ||
                (host != null &&
                (host.equalsIgnoreCase("wa.me") ||
                 host.equalsIgnoreCase("whatsapp.com") ||
                 host.endsWith(".whatsapp.com")));

        if (!isWhatsApp) {
            return false;
        }

        try {
            Uri targetUri = uri;

            if ("whatsapp".equalsIgnoreCase(scheme)) {

                String phone = uri.getQueryParameter("phone");
                String message = uri.getQueryParameter("text");

                if (phone != null && !phone.isEmpty()) {

                    Uri.Builder builder = new Uri.Builder()
                            .scheme("https")
                            .authority("wa.me")
                            .appendPath(phone);

                    if (message != null) {
                        builder.appendQueryParameter("text", message);
                    }

                    targetUri = builder.build();

                } else {
                    targetUri = Uri.parse("https://www.whatsapp.com/");
                }
            }

            Intent intent =
                    new Intent(Intent.ACTION_VIEW, targetUri);

            startActivity(intent);

        } catch (Exception e) {

            try {
                Intent fallback = new Intent(
                        Intent.ACTION_VIEW,
                        Uri.parse("https://www.whatsapp.com/")
                );

                startActivity(fallback);

            } catch (Exception ignored) {
            }
        }

        return true;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {

        super.onCreate(savedInstanceState);

        int green = 0xFFDDF5E5;

        // Main application container
        rootLayout = new FrameLayout(this);
        rootLayout.setBackgroundColor(green);

        webView = new WebView(this);

        rootLayout.addView(
                webView,
                new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                )
        );

        setContentView(rootLayout);

        getWindow().setStatusBarColor(green);
        getWindow().getDecorView().setBackgroundColor(green);

        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        );

        webView.setBackgroundColor(green);

        // Keep WebView content below Android system bars
        ViewCompat.setOnApplyWindowInsetsListener(
                webView,
                (view, windowInsets) -> {

                    Insets systemBars = windowInsets.getInsets(
                            WindowInsetsCompat.Type.systemBars()
                    );

                    view.setPadding(
                            systemBars.left,
                            systemBars.top,
                            systemBars.right,
                            systemBars.bottom
                    );

                    return windowInsets;
                }
        );

        ViewCompat.requestApplyInsets(webView);

        WebSettings settings = webView.getSettings();

        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setLoadsImagesAutomatically(true);

        // Force WebView to load the latest website files
        webView.clearCache(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);

        // Correct mobile viewport rendering
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(false);
        settings.setTextZoom(100);
        webView.setInitialScale(0);

        webView.setWebViewClient(new WebViewClient() {

            @Override
            public boolean shouldOverrideUrlLoading(
                    WebView view,
                    WebResourceRequest request) {

                return openWhatsApp(
                        request.getUrl().toString()
                );
            }

            @Override
            public boolean shouldOverrideUrlLoading(
                    WebView view,
                    String url) {

                return openWhatsApp(url);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {

            @Override
            public boolean onShowFileChooser(
                    WebView view,
                    ValueCallback<Uri[]> callback,
                    FileChooserParams params) {

                if (fileCallback != null) {
                    fileCallback.onReceiveValue(null);
                }

                fileCallback = callback;

                try {
                    Intent intent = params.createIntent();

                    startActivityForResult(
                            intent,
                            FILE_CHOOSER_REQUEST
                    );

                    return true;

                } catch (Exception e) {

                    fileCallback = null;
                    callback.onReceiveValue(null);

                    return false;
                }
            }
        });

        if (savedInstanceState != null) {

            android.webkit.WebBackForwardList restored =
                    webView.restoreState(savedInstanceState);

            if (restored == null) {
                webView.loadUrl(WEBSITE_URL);
            }

        } else {
            webView.loadUrl(WEBSITE_URL);
        }

        // Show animated splash over the website
        showAnimatedSplash();
    }

    // Animated opening screen
    private void showAnimatedSplash() {

        splashFinished = false;

        splashView = new SplashView(this);

        rootLayout.addView(
                splashView,
                new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                )
        );

        // Start fade at 9 seconds, finish at 10 seconds
        rootLayout.postDelayed(() -> {

            if (isFinishing() || isDestroyed()) {
                return;
            }

            if (splashView != null) {

                splashView.animate()
                        .alpha(0f)
                        .setDuration(1000)
                        .withEndAction(() -> {

                            if (rootLayout != null &&
                                    splashView != null) {

                                rootLayout.removeView(splashView);
                                splashView = null;
                            }

                            splashFinished = true;

                            // Check updates after splash screen
                            checkForUpdate();
                        })
                        .start();

            } else {

                splashFinished = true;
                checkForUpdate();
            }

        }, 9000);
    }

    // Animated birds and brand name
    private static class SplashView extends View {

        private final Paint paint =
                new Paint(Paint.ANTI_ALIAS_FLAG);

        private final long startTime =
                SystemClock.uptimeMillis();

        private final String brand = "iskaiibi.online";

        private final int birdCount = 14;

        private final float density;

        public SplashView(android.content.Context context) {

            super(context);

            density = getResources()
                    .getDisplayMetrics().density;

            setLayerType(View.LAYER_TYPE_SOFTWARE, null);
        }

        @Override
        protected void onDraw(Canvas canvas) {

            super.onDraw(canvas);

            float elapsed =
                    (SystemClock.uptimeMillis() - startTime)
                            / 1000f;

            float w = getWidth();
            float h = getHeight();

            float cx = w / 2f;
            float cy = h / 2f;

            canvas.drawColor(0xFFDDF5E5);

            // Soft green background decoration
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(0x2270B987);

            canvas.drawCircle(
                    cx,
                    cy - 25f * density,
                    w * 0.38f,
                    paint
            );

            paint.setColor(0x1870B987);

            canvas.drawCircle(
                    cx,
                    cy - 25f * density,
                    w * 0.27f,
                    paint
            );

            // Smooth bird gathering animation
            float progress = Math.min(1f, elapsed / 7f);

            progress =
                    progress * progress * (3f - 2f * progress);

            for (int i = 0; i < birdCount; i++) {

                float angle =
                        (float) (i * Math.PI * 2 / birdCount);

                float startX =
                        cx + (float) Math.cos(angle) * w * 0.48f;

                float startY =
                        cy - 55f * density
                        + (float) Math.sin(angle) * h * 0.31f;

                float targetX =
                        cx + (i - (birdCount - 1) / 2f)
                        * 15f * density;

                float targetY =
                        cy - 100f * density
                        + (float) Math.sin(angle) * 15f * density;

                float x =
                        startX + (targetX - startX) * progress;

                float y =
                        startY + (targetY - startY) * progress;

                float wingMotion =
                        (float) Math.sin(
                                elapsed * 5f + i
                        ) * 5f * density;

                paint.setColor(0xFF237A4A);
                paint.setStyle(Paint.Style.STROKE);
                paint.setStrokeWidth(2.5f * density);
                paint.setStrokeCap(Paint.Cap.ROUND);

                Path bird = new Path();

                bird.moveTo(
                        x - 10f * density,
                        y + wingMotion
                );

                bird.quadTo(
                        x - 5f * density,
                        y - 7f * density,
                        x,
                        y
                );

                bird.quadTo(
                        x + 5f * density,
                        y - 7f * density,
                        x + 10f * density,
                        y + wingMotion
                );

                canvas.drawPath(bird, paint);
            }

            // Brand name gradually appears
            float textAlpha = Math.max(
                    0f,
                    Math.min(1f, (elapsed - 5.2f) / 1.8f)
            );

            paint.setStyle(Paint.Style.FILL);

            paint.setColor(
                    Color.argb(
                            (int) (255 * textAlpha),
                            23,
                            107,
                            59
                    )
            );

            paint.setTypeface(
                    Typeface.create(
                            "sans-serif",
                            Typeface.BOLD
                    )
            );

            paint.setTextAlign(Paint.Align.CENTER);

            paint.setTextSize(
                    Math.min(w * 0.085f, 35f * density)
            );

            canvas.drawText(
                    brand,
                    cx,
                    cy + 30f * density,
                    paint
            );

            // Somali tagline
            paint.setTextSize(13f * density);

            paint.setTypeface(
                    Typeface.create(
                            "sans-serif",
                            Typeface.NORMAL
                    )
            );

            paint.setColor(
                    Color.argb(
                            (int) (190 * textAlpha),
                            40,
                            107,
                            69
                    )
            );

            canvas.drawText(
                    "Suuqaaga • Fursadahaaga",
                    cx,
                    cy + 65f * density,
                    paint
            );

            // Continue animation frames
            if (elapsed < 9f) {
                postInvalidateDelayed(16);
            }
        }
    }

    // فحص وجود إصدار جديد
    private void checkForUpdate() {

        executor.execute(() -> {

            HttpURLConnection connection = null;

            try {

                URL url = new URL(UPDATE_JSON_URL);

                connection =
                        (HttpURLConnection) url.openConnection();

                connection.setConnectTimeout(15000);
                connection.setReadTimeout(15000);
                connection.setRequestMethod("GET");

                if (connection.getResponseCode() !=
                        HttpURLConnection.HTTP_OK) {
                    return;
                }

                StringBuilder response = new StringBuilder();

                try (InputStream input =
                             connection.getInputStream()) {

                    byte[] buffer = new byte[4096];
                    int count;

                    while ((count = input.read(buffer)) != -1) {
                        response.append(
                                new String(buffer, 0, count, "UTF-8")
                        );
                    }
                }

                JSONObject json =
                        new JSONObject(response.toString());

                int remoteVersion =
                        json.getInt("versionCode");

                String remoteName =
                        json.getString("versionName");

                String apkUrl =
                        json.getString("apkUrl");

                PackageInfo packageInfo =
                        getPackageManager().getPackageInfo(
                                getPackageName(), 0
                        );

                long installedVersion;

                if (Build.VERSION.SDK_INT >=
                        Build.VERSION_CODES.P) {

                    installedVersion =
                            packageInfo.getLongVersionCode();

                } else {
                    installedVersion =
                            packageInfo.versionCode;
                }

                if (remoteVersion > installedVersion) {

                    runOnUiThread(() ->
                            showUpdateDialog(remoteName, apkUrl)
                    );
                }

            } catch (Exception ignored) {

            } finally {

                if (connection != null) {
                    connection.disconnect();
                }
            }
        });
    }

    // سؤال المستخدم قبل التحديث
    private void showUpdateDialog(
            String versionName,
            String apkUrl) {

        if (isFinishing() || isDestroyed()) {
            return;
        }

        new AlertDialog.Builder(this)
                .setTitle("تحديث تطبيق Iska Iibi")
                .setMessage(
                        "تتوفر نسخة جديدة " + versionName +
                        ". هل تريد تنزيل التحديث الآن؟"
                )
                .setPositiveButton("تحديث", (dialog, which) ->
                        downloadUpdate(apkUrl)
                )
                .setNegativeButton("لاحقاً", null)
                .show();
    }

    // تنزيل ملف APK
    private void downloadUpdate(String apkUrl) {

        if (updateDownloadRunning) {
            return;
        }

        updateDownloadRunning = true;

        Toast.makeText(
                this,
                "جارٍ تنزيل التحديث...",
                Toast.LENGTH_LONG
        ).show();

        executor.execute(() -> {

            HttpURLConnection connection = null;

            try {

                URL url = new URL(apkUrl);

                connection =
                        (HttpURLConnection) url.openConnection();

                connection.setConnectTimeout(15000);
                connection.setReadTimeout(60000);
                connection.setInstanceFollowRedirects(true);

                if (connection.getResponseCode() !=
                        HttpURLConnection.HTTP_OK) {

                    throw new Exception("فشل تنزيل ملف التحديث");
                }

                File updateDirectory =
                        new File(getExternalFilesDir(null), "updates");

                if (!updateDirectory.exists() &&
                        !updateDirectory.mkdirs()) {

                    throw new Exception("تعذر إنشاء مجلد التحديث");
                }

                File apkFile =
                        new File(updateDirectory, "app-update.apk");

                try (InputStream input =
                             connection.getInputStream();

                     FileOutputStream output =
                             new FileOutputStream(apkFile)) {

                    byte[] buffer = new byte[8192];
                    int count;

                    while ((count = input.read(buffer)) != -1) {
                        output.write(buffer, 0, count);
                    }

                    output.flush();
                }

                if (!apkFile.exists() || apkFile.length() == 0) {
                    throw new Exception("ملف APK غير صالح");
                }

                pendingInstallFile = apkFile;

                runOnUiThread(this::installDownloadedUpdate);

            } catch (Exception e) {

                runOnUiThread(() -> {

                    Toast.makeText(
                            this,
                            "تعذر تنزيل التحديث. تحقق من الإنترنت.",
                            Toast.LENGTH_LONG
                    ).show();

                });

            } finally {

                if (connection != null) {
                    connection.disconnect();
                }

                updateDownloadRunning = false;
            }
        });
    }

    // تثبيت النسخة التي تم تنزيلها
    private void installDownloadedUpdate() {

        if (pendingInstallFile == null ||
                !pendingInstallFile.exists()) {
            return;
        }

        if (Build.VERSION.SDK_INT >=
                Build.VERSION_CODES.O &&
                !getPackageManager().canRequestPackageInstalls()) {

            waitingForInstallPermission = true;

            new AlertDialog.Builder(this)
                    .setTitle("إذن تثبيت التحديث")
                    .setMessage(
                            "اسمح للتطبيق بتثبيت التحديث من هذا المصدر، " +
                            "ثم ارجع إلى التطبيق."
                    )
                    .setPositiveButton("فتح الإعدادات",
                            (dialog, which) -> {

                                Intent intent = new Intent(
                                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                        Uri.parse("package:" + getPackageName())
                                );

                                startActivity(intent);
                            })
                    .setNegativeButton("إلغاء", null)
                    .show();

            return;
        }

        try {

            Uri apkUri = FileProvider.getUriForFile(
                    this,
                    FILE_PROVIDER_AUTHORITY,
                    pendingInstallFile
            );

            Intent intent = new Intent(Intent.ACTION_VIEW);

            intent.setDataAndType(
                    apkUri,
                    "application/vnd.android.package-archive"
            );

            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

            startActivity(intent);

        } catch (Exception e) {

            Toast.makeText(
                    this,
                    "تعذر فتح مثبت التطبيق.",
                    Toast.LENGTH_LONG
            ).show();
        }
    }

    @Override
    protected void onResume() {

        super.onResume();

        if (waitingForInstallPermission &&
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                getPackageManager().canRequestPackageInstalls()) {

            waitingForInstallPermission = false;
            installDownloadedUpdate();
        }
    }

    // تحديث قياسات WebView عند تغيير اتجاه الشاشة
    @Override
    public void onConfigurationChanged(Configuration newConfig) {

        super.onConfigurationChanged(newConfig);

        if (webView != null) {

            webView.post(() -> {
                webView.requestLayout();
                webView.invalidate();
            });
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {

        super.onSaveInstanceState(outState);

        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onActivityResult(
            int requestCode,
            int resultCode,
            Intent data) {

        super.onActivityResult(
                requestCode,
                resultCode,
                data
        );

        if (requestCode == FILE_CHOOSER_REQUEST &&
                fileCallback != null) {

            Uri[] results =
                    WebChromeClient.FileChooserParams.parseResult(
                            resultCode,
                            data
                    );

            fileCallback.onReceiveValue(results);
            fileCallback = null;
        }
    }

    @Override
    public void onBackPressed() {

        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {

        if (fileCallback != null) {
            fileCallback.onReceiveValue(null);
            fileCallback = null;
        }

        if (splashView != null) {
            splashView.animate().cancel();
            splashView = null;
        }

        if (webView != null) {
            webView.destroy();
            webView = null;
        }

        executor.shutdownNow();

        super.onDestroy();
    }
}
