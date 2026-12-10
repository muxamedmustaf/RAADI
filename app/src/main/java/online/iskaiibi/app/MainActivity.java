package online.iskaiibi.app;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;

public class MainActivity extends Activity {

    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;

    private static final String WEBSITE_URL = "https://iskaiibi.online";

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

            Intent intent = new Intent(Intent.ACTION_VIEW, targetUri);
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

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setLoadsImagesAutomatically(true);

        webView.setWebViewClient(new WebViewClient() {

            @Override
            public boolean shouldOverrideUrlLoading(
                    WebView view,
                    WebResourceRequest request) {

                return openWhatsApp(request.getUrl().toString());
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
                    startActivityForResult(intent, 100);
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

        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == 100 && fileCallback != null) {
            Uri[] results =
                    WebChromeClient.FileChooserParams.parseResult(
                            resultCode, data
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

        if (webView != null) {
            webView.destroy();
            webView = null;
        }

        super.onDestroy();
    }
}
