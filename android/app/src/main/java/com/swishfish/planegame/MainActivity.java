package com.swishfish.planegame;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * SwishFish: The Plane Game — Native Fire OS / Android Wrapper
 *
 * Features:
 *  - Live-updating hybrid architecture: loads https://www.swishfish.com when online so game updates
 *    deliver immediately without requiring re-approval on Amazon Appstore.
 *  - Same-origin offline fallback: when offline (or if Wi-Fi drops), serves the bundled game assets
 *    from assets/www/ under the exact same https://www.swishfish.com origin so login, wallet,
 *    upgrades, themes, and high scores stay unified and 100% playable offline.
 *  - Persistent native WebView storage (localStorage, IndexedDB, cookies flushed to disk) so logins
 *    never reset in Amazon Kids profiles.
 *  - Child-safe domain lock: blocks navigating away from swishfish.com.
 */
public class MainActivity extends Activity {

    private static final String GAME_URL = "https://www.swishfish.com/";
    private static final String ASSET_ROOT = "www";

    private WebView webView;
    private volatile boolean offlineFallbackMode = false;
    private long lastBackPressMs = 0L;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Keep tablet screen awake during flight and run edge-to-edge fullscreen
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        applyImmersiveFullscreen();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#037EB4"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setHapticFeedbackEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        }

        // Persist login & save cookies reliably across app restarts (including Amazon Kids profiles)
        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cookieManager.setAcceptThirdPartyCookies(webView, true);
        }

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new SwishFishWebViewClient());

        setContentView(webView);

        // Start in offline fallback immediately if tablet has no internet connection
        offlineFallbackMode = !isNetworkAvailable();
        webView.loadUrl(GAME_URL);
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyImmersiveFullscreen();
        if (webView != null) {
            webView.onResume();
            webView.resumeTimers();
            webView.evaluateJavascript("window.dispatchEvent(new Event('pageshow'));", null);
        }
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            // Immediately stop game music when backgrounded or tablet screen locks
            webView.evaluateJavascript("window.dispatchEvent(new Event('pagehide'));", null);
            webView.onPause();
            webView.pauseTimers();
        }
        flushCookiesSafely();
        super.onPause();
    }

    @Override
    protected void onStop() {
        flushCookiesSafely();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        flushCookiesSafely();
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveFullscreen();
        }
    }

    @Override
    public void onBackPressed() {
        long now = System.currentTimeMillis();
        if (now - lastBackPressMs < 2000L) {
            super.onBackPressed();
        } else {
            lastBackPressMs = now;
            Toast.makeText(this, "Press Back again to exit SwishFish", Toast.LENGTH_SHORT).show();
        }
    }

    @SuppressWarnings("deprecation")
    private void applyImmersiveFullscreen() {
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        );
    }

    private void flushCookiesSafely() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                CookieManager.getInstance().flush();
            }
        } catch (Throwable ignored) {
        }
    }

    private boolean isNetworkAvailable() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Network active = cm.getActiveNetwork();
                if (active == null) return false;
                NetworkCapabilities caps = cm.getNetworkCapabilities(active);
                return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
            } else {
                @SuppressWarnings("deprecation")
                NetworkInfo info = cm.getActiveNetworkInfo();
                return info != null && info.isConnected();
            }
        } catch (Throwable ignored) {
            return false;
        }
    }

    private boolean isAllowedGameHost(String host) {
        if (host == null) return false;
        String lower = host.toLowerCase(Locale.US);
        return lower.equals("www.swishfish.com") || lower.equals("swishfish.com");
    }

    private class SwishFishWebViewClient extends WebViewClient {

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null) return true;
            // Child-safe lock: keep navigation strictly inside swishfish.com
            return !isAllowedGameHost(uri.getHost());
        }

        @SuppressWarnings("deprecation")
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            if (url == null) return true;
            Uri uri = Uri.parse(url);
            return !isAllowedGameHost(uri.getHost());
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            super.onReceivedError(view, request, error);
            if (request != null && request.isForMainFrame() && !offlineFallbackMode) {
                offlineFallbackMode = true;
                view.post(() -> {
                    if (webView != null) webView.loadUrl(GAME_URL);
                });
            }
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
            super.onReceivedHttpError(view, request, errorResponse);
            if (request != null && request.isForMainFrame() && errorResponse != null
                    && errorResponse.getStatusCode() >= 500 && !offlineFallbackMode) {
                offlineFallbackMode = true;
                view.post(() -> {
                    if (webView != null) webView.loadUrl(GAME_URL);
                });
            }
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (request == null || !"GET".equalsIgnoreCase(request.getMethod())) {
                return super.shouldInterceptRequest(view, request);
            }

            Uri uri = request.getUrl();
            if (uri == null || !isAllowedGameHost(uri.getHost())) {
                return super.shouldInterceptRequest(view, request);
            }

            // When online (and not already in offline fallback), let WebView load the latest live site!
            if (!offlineFallbackMode && isNetworkAvailable()) {
                return super.shouldInterceptRequest(view, request);
            }

            // Offline fallback: serve bundled assets/www/<path> under the exact https://www.swishfish.com origin
            WebResourceResponse local = loadBundledAsset(uri.getPath(), request.getRequestHeaders());
            if (local != null) {
                return local;
            }
            return super.shouldInterceptRequest(view, request);
        }
    }

    private WebResourceResponse loadBundledAsset(String rawPath, Map<String, String> reqHeaders) {
        String path = (rawPath == null || rawPath.isEmpty() || "/".equals(rawPath)) ? "index.html" : rawPath;
        while (path.startsWith("/")) {
            path = path.substring(1);
        }
        if (path.isEmpty() || path.endsWith("/")) {
            path = path + "index.html";
        }
        if (path.contains("..")) {
            return null;
        }

        AssetManager am = getAssets();
        String assetPath = ASSET_ROOT + "/" + path;
        String mime = guessMimeType(path);
        String encoding = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json")
                ? "UTF-8" : null;

        String rangeHeader = null;
        if (reqHeaders != null) {
            for (Map.Entry<String, String> entry : reqHeaders.entrySet()) {
                if ("range".equalsIgnoreCase(entry.getKey())) {
                    rangeHeader = entry.getValue();
                    break;
                }
            }
        }

        try {
            InputStream stream = am.open(assetPath);
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache");
            headers.put("Accept-Ranges", "bytes");
            headers.put("Access-Control-Allow-Origin", "https://www.swishfish.com");

            // Handle HTTP 206 Partial Content range requests cleanly for bundled HTML5 <audio> playback
            if (rangeHeader != null && rangeHeader.toLowerCase(Locale.US).startsWith("bytes=")) {
                byte[] full = readAllBytes(stream);
                stream.close();
                int total = full.length;
                String spec = rangeHeader.substring(6).trim();
                int dash = spec.indexOf('-');
                int start = 0;
                int end = total - 1;
                if (dash >= 0) {
                    String sPart = spec.substring(0, dash).trim();
                    String ePart = spec.substring(dash + 1).trim();
                    if (!sPart.isEmpty()) start = Integer.parseInt(sPart);
                    if (!ePart.isEmpty()) end = Integer.parseInt(ePart);
                }
                if (start < 0) start = 0;
                if (end >= total) end = total - 1;
                if (start > end || start >= total) {
                    return new WebResourceResponse(mime, encoding, 416, "Range Not Satisfiable", headers,
                            new ByteArrayInputStream(new byte[0]));
                }
                int len = end - start + 1;
                headers.put("Content-Range", "bytes " + start + "-" + end + "/" + total);
                headers.put("Content-Length", String.valueOf(len));
                return new WebResourceResponse(
                        mime,
                        encoding,
                        206,
                        "Partial Content",
                        headers,
                        new ByteArrayInputStream(full, start, len)
                );
            }

            return new WebResourceResponse(mime, encoding, 200, "OK", headers, stream);
        } catch (IOException ignored) {
            return null;
        }
    }

    private static byte[] readAllBytes(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) != -1) {
            out.write(buf, 0, n);
        }
        return out.toByteArray();
    }

    private static String guessMimeType(String path) {
        String lower = path.toLowerCase(Locale.US);
        if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".mp3")) return "audio/mpeg";
        if (lower.endsWith(".wav")) return "audio/wav";
        if (lower.endsWith(".m4a")) return "audio/mp4";
        return "application/octet-stream";
    }
}
