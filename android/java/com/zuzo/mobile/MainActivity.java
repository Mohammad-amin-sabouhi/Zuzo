package com.zuzo.mobile;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

public class MainActivity extends Activity {
    private static final int REQ_AUDIO = 7001;
    private static final int REQ_CAMERA = 7002;
    private static final int REQ_GALLERY = 7003;

    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private final AtomicInteger uttSeq = new AtomicInteger(0);

    private SpeechRecognizer recognizer;
    private boolean recognizing = false;
    private String pendingListenLang = "fa-IR";

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newCachedThreadPool();
    private final Map<String, HttpURLConnection> httpConns = new ConcurrentHashMap<>();
    private final Set<String> aborted = Collections.newSetFromMap(new ConcurrentHashMap<String, Boolean>());

    private Uri pendingCameraUri;
    private int insetTop = 0, insetBottom = 0, insetIme = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(11, 10, 15));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " ZuzoAndroid/1.3.9");

        webView.addJavascriptInterface(new Bridge(), "ZuzoNative");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if (scheme != null && (scheme.startsWith("http") || scheme.equals("mailto") || scheme.equals("tel"))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) {}
                    return true;
                }
                return false;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage msg) {
                return true;
            }
        });
        webView.setOnApplyWindowInsetsListener((v, insets) -> {
            updateInsets(insets);
            return insets;
        });

        setContentView(webView);
        webView.loadUrl("file:///android_asset/www/index.html");
        webView.post(() -> webView.requestApplyInsets());

        initTts();
    }

    private int pxToDp(int px) {
        float d = getResources().getDisplayMetrics().density;
        return d > 0 ? Math.round(px / d) : px;
    }

    private void updateInsets(WindowInsets insets) {
        int top, bottom, ime = 0;
        if (Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
            android.graphics.Insets im = insets.getInsets(WindowInsets.Type.ime());
            top = pxToDp(bars.top);
            bottom = pxToDp(bars.bottom);
            ime = pxToDp(im.bottom);
        } else {
            top = pxToDp(insets.getSystemWindowInsetTop());
            bottom = pxToDp(insets.getSystemWindowInsetBottom());
        }
        if (top == insetTop && bottom == insetBottom && ime == insetIme) return;
        insetTop = top; insetBottom = bottom; insetIme = ime;
        try {
            JSONObject o = new JSONObject();
            o.put("top", insetTop); o.put("bottom", insetBottom); o.put("ime", insetIme);
            js("window.__nativeInsets&&window.__nativeInsets(" + o.toString() + ")");
        } catch (Exception ignored) {}
    }

    private String insetsJson() {
        try {
            JSONObject o = new JSONObject();
            o.put("top", insetTop); o.put("bottom", insetBottom); o.put("ime", insetIme);
            return o.toString();
        } catch (Exception e) {
            return "{\"top\":0,\"bottom\":0,\"ime\":0}";
        }
    }

    private void js(final String script) {
        mainHandler.post(() -> {
            if (webView != null) {
                try { webView.evaluateJavascript(script, null); } catch (Exception ignored) {}
            }
        });
    }

    private void initTts() {
        try {
            tts = new TextToSpeech(this, status -> {
                ttsReady = status == TextToSpeech.SUCCESS;
                if (ttsReady) {
                    try {
                        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                            @Override public void onStart(String utteranceId) { ttsEvent("start", utteranceId); }
                            @Override public void onDone(String utteranceId) { ttsEvent("done", utteranceId); }
                            @Override public void onError(String utteranceId) { ttsEvent("error", utteranceId); }
                        });
                    } catch (Exception ignored) {}
                }
            });
        } catch (Exception e) {
            ttsReady = false;
        }
    }

    private void ttsEvent(String type, String id) {
        try {
            JSONObject o = new JSONObject();
            o.put("type", type); o.put("id", id == null ? "" : id);
            js("window.__nativeTts&&window.__nativeTts(" + o.toString() + ")");
        } catch (Exception ignored) {}
    }

    private void speechEvent(JSONObject o) {
        js("window.__nativeSpeech&&window.__nativeSpeech(" + o.toString() + ")");
    }

    private void initRecognizer() {
        if (recognizer != null) return;
        recognizer = SpeechRecognizer.createSpeechRecognizer(this);
        recognizer.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle params) {
                try { JSONObject o = new JSONObject(); o.put("type", "ready"); speechEvent(o); } catch (Exception ignored) {}
            }
            @Override public void onBeginningOfSpeech() {
                try { JSONObject o = new JSONObject(); o.put("type", "speech"); speechEvent(o); } catch (Exception ignored) {}
            }
            @Override public void onRmsChanged(float rmsdB) {
                try {
                    if (rmsdB > 0) {
                        JSONObject o = new JSONObject(); o.put("type", "level"); o.put("value", rmsdB); speechEvent(o);
                    }
                } catch (Exception ignored) {}
            }
            @Override public void onBufferReceived(byte[] buffer) {}
            @Override public void onEndOfSpeech() {
                try { JSONObject o = new JSONObject(); o.put("type", "end"); speechEvent(o); } catch (Exception ignored) {}
            }
            @Override public void onError(int error) {
                recognizing = false;
                String code;
                switch (error) {
                    case SpeechRecognizer.ERROR_NO_MATCH:
                    case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                        code = "no-speech"; break;
                    case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                        code = "permission"; break;
                    case SpeechRecognizer.ERROR_AUDIO:
                        code = "audio"; break;
                    case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                        code = "busy"; break;
                    case SpeechRecognizer.ERROR_NETWORK:
                    case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                        code = "network"; break;
                    default:
                        code = "error-" + error; break;
                }
                try {
                    JSONObject o = new JSONObject();
                    o.put("type", "error"); o.put("code", code); o.put("nativeCode", error);
                    speechEvent(o);
                } catch (Exception ignored) {}
            }
            @Override public void onResults(Bundle results) {
                recognizing = false;
                String text = "";
                ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (list != null && !list.isEmpty()) text = list.get(0);
                try {
                    JSONObject o = new JSONObject();
                    o.put("type", "final"); o.put("text", text == null ? "" : text);
                    speechEvent(o);
                } catch (Exception ignored) {}
            }
            @Override public void onPartialResults(Bundle partialResults) {
                ArrayList<String> list = partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (list != null && !list.isEmpty()) {
                    try {
                        JSONObject o = new JSONObject();
                        o.put("type", "partial"); o.put("text", list.get(0));
                        speechEvent(o);
                    } catch (Exception ignored) {}
                }
            }
            @Override public void onEvent(int eventType, Bundle params) {}
        });
    }

    private void startRecognition(String lang) {
        try {
            if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                JSONObject o = new JSONObject();
                o.put("type", "error"); o.put("code", "unavailable");
                speechEvent(o);
                return;
            }
            initRecognizer();
            if (recognizing) {
                try { recognizer.cancel(); } catch (Exception ignored) {}
                recognizing = false;
                mainHandler.postDelayed(() -> startRecognition(lang), 180);
                return;
            }
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang == null || lang.isEmpty() ? "fa-IR" : lang);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang == null || lang.isEmpty() ? "fa-IR" : lang);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 800L);
            recognizer.startListening(intent);
            recognizing = true;
            JSONObject o = new JSONObject();
            o.put("type", "started");
            speechEvent(o);
        } catch (Exception e) {
            recognizing = false;
            try {
                JSONObject o = new JSONObject();
                o.put("type", "error"); o.put("code", "start-failed"); o.put("message", String.valueOf(e.getMessage()));
                speechEvent(o);
            } catch (Exception ignored) {}
        }
    }

    private void handleSpeechError(String code) {
        try {
            JSONObject o = new JSONObject();
            o.put("type", "error"); o.put("code", code);
            speechEvent(o);
        } catch (Exception ignored) {}
    }

    private void handleCameraResult(int resultCode) {
        if (resultCode != RESULT_OK || pendingCameraUri == null) {
            sendImageCanceled();
            return;
        }
        Uri uri = pendingCameraUri;
        pendingCameraUri = null;
        io.execute(() -> decodeAndSend(uri));
    }

    private void handleGalleryResult(Intent data) {
        if (data == null || data.getData() == null) { sendImageCanceled(); return; }
        Uri uri = data.getData();
        io.execute(() -> decodeAndSend(uri));
    }

    private void sendImageCanceled() {
        js("window.__nativeImage&&window.__nativeImage({canceled:true})");
    }

    private void decodeAndSend(Uri uri) {
        try {
            InputStream is = getContentResolver().openInputStream(uri);
            if (is == null) throw new Exception("empty image");
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeStream(is, null, bounds);
            is.close();
            int sample = 1;
            int maxDim = 1600;
            while (bounds.outWidth / sample > maxDim * 2 || bounds.outHeight / sample > maxDim * 2) sample *= 2;

            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sample;
            is = getContentResolver().openInputStream(uri);
            Bitmap bmp = BitmapFactory.decodeStream(is, null, opts);
            is.close();
            if (bmp == null) throw new Exception("could not decode image");

            int orientation = ExifInterface.ORIENTATION_NORMAL;
            try {
                InputStream ex = getContentResolver().openInputStream(uri);
                if (ex != null) {
                    ExifInterface exif = new ExifInterface(ex);
                    orientation = exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
                    ex.close();
                }
            } catch (Exception ignored) {}

            Matrix m = new Matrix();
            if (orientation == ExifInterface.ORIENTATION_ROTATE_90) m.postRotate(90);
            else if (orientation == ExifInterface.ORIENTATION_ROTATE_180) m.postRotate(180);
            else if (orientation == ExifInterface.ORIENTATION_ROTATE_270) m.postRotate(270);
            else if (orientation == ExifInterface.ORIENTATION_FLIP_HORIZONTAL) m.postScale(-1, 1);
            else if (orientation == ExifInterface.ORIENTATION_FLIP_VERTICAL) m.postScale(1, -1);

            Bitmap out = bmp;
            if (!m.isIdentity()) {
                out = Bitmap.createBitmap(bmp, 0, 0, bmp.getWidth(), bmp.getHeight(), m, true);
                if (out != bmp) bmp.recycle();
            }
            int w = out.getWidth(), h = out.getHeight();
            float scale = Math.min(1f, maxDim / (float) Math.max(w, h));
            if (scale < 1f) {
                Bitmap scaled = Bitmap.createScaledBitmap(out, Math.round(w * scale), Math.round(h * scale), true);
                if (scaled != out) out.recycle();
                out = scaled;
            }
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            out.compress(Bitmap.CompressFormat.JPEG, 82, bos);
            out.recycle();
            String b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
            JSONObject o = new JSONObject();
            o.put("dataUrl", "data:image/jpeg;base64," + b64);
            o.put("name", "image.jpg");
            js("window.__nativeImage&&window.__nativeImage(" + o.toString() + ")");
        } catch (Throwable t) {
            try {
                JSONObject o = new JSONObject();
                o.put("error", String.valueOf(t.getMessage()));
                js("window.__nativeImage&&window.__nativeImage(" + o.toString() + ")");
            } catch (Exception ignored) {}
        }
    }

    private void applySystemBars(String colorHex, boolean darkIcons) {
        try {
            int color;
            if (colorHex == null || colorHex.equalsIgnoreCase("transparent")) color = Color.TRANSPARENT;
            else color = Color.parseColor(colorHex);
            getWindow().setStatusBarColor(color);
            getWindow().setNavigationBarColor(Color.TRANSPARENT);
            if (Build.VERSION.SDK_INT >= 30) {
                WindowInsetsController c = getWindow().getInsetsController();
                if (c != null) {
                    int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    c.setSystemBarsAppearance(darkIcons ? mask : 0, mask);
                }
            } else {
                int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
                if (darkIcons) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                if (Build.VERSION.SDK_INT >= 26 && darkIcons) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                getWindow().getDecorView().setSystemUiVisibility(flags);
            }
        } catch (Exception ignored) {}
    }

    private void shareTextInternal(String text) {
        try {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
            startActivity(Intent.createChooser(i, "اشتراک‌گذاری"));
        } catch (Exception e) {
            toastInternal("اشتراک‌گذاری ممکن نشد");
        }
    }

    private void shareImageInternal(String dataUrl, String text) {
        try {
            String b64 = dataUrl;
            int comma = dataUrl.indexOf(',');
            if (comma >= 0) b64 = dataUrl.substring(comma + 1);
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            File dir = new File(getCacheDir(), "share");
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, "zuzo_" + System.currentTimeMillis() + ".jpg");
            FileOutputStream fos = new FileOutputStream(f);
            fos.write(bytes);
            fos.close();
            Uri uri = ZuzoFileProvider.getUriForFile(this, f);
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("image/jpeg");
            i.putExtra(Intent.EXTRA_STREAM, uri);
            if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, "اشتراک‌گذاری تصویر"));
        } catch (Exception e) {
            toastInternal("اشتراک‌گذاری تصویر ممکن نشد");
        }
    }

    private void toastInternal(String msg) {
        mainHandler.post(() -> Toast.makeText(this, msg == null ? "" : msg, Toast.LENGTH_SHORT).show());
    }

    private void runHttpRequest(final String id, final String method, final String url, final String headersJson, final String body) {
        io.execute(() -> {
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) new URL(url).openConnection();
                conn.setRequestMethod(method == null ? "GET" : method.toUpperCase(Locale.US));
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(120000);
                conn.setInstanceFollowRedirects(true);
                conn.setRequestProperty("Accept", "application/json");
                if (headersJson != null && !headersJson.trim().isEmpty()) {
                    JSONObject h = new JSONObject(headersJson);
                    Iterator<String> it = h.keys();
                    while (it.hasNext()) {
                        String k = it.next();
                        conn.setRequestProperty(k, h.optString(k));
                    }
                }
                httpConns.put(id, conn);
                if (body != null && !body.isEmpty() && !"GET".equalsIgnoreCase(method)) {
                    byte[] data = body.getBytes(StandardCharsets.UTF_8);
                    if (conn.getRequestProperty("Content-Type") == null) conn.setRequestProperty("Content-Type", "application/json");
                    conn.setDoOutput(true);
                    conn.setFixedLengthStreamingMode(data.length);
                    OutputStream os = conn.getOutputStream();
                    os.write(data);
                    os.close();
                }
                int code = conn.getResponseCode();
                InputStream is = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
                String text = readAll(is);
                js("window.__nativeHttpDone&&window.__nativeHttpDone(" + JSONObject.quote(id) + "," + code + "," + JSONObject.quote(text) + ")");
            } catch (Exception e) {
                if (!aborted.contains(id)) {
                    try {
                        js("window.__nativeHttpError&&window.__nativeHttpError(" + JSONObject.quote(id) + "," + JSONObject.quote(String.valueOf(e.getMessage())) + ")");
                    } catch (Exception ignored) {}
                }
            } finally {
                if (conn != null) { try { conn.disconnect(); } catch (Exception ignored) {} }
                httpConns.remove(id);
                aborted.remove(id);
            }
        });
    }

    private void runHttpStream(final String id, final String url, final String headersJson, final String body) {
        io.execute(() -> {
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) new URL(url).openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(180000);
                conn.setInstanceFollowRedirects(true);
                conn.setRequestProperty("Accept", "text/event-stream");
                conn.setRequestProperty("Content-Type", "application/json");
                if (headersJson != null && !headersJson.trim().isEmpty()) {
                    JSONObject h = new JSONObject(headersJson);
                    Iterator<String> it = h.keys();
                    while (it.hasNext()) {
                        String k = it.next();
                        if (!"Accept".equalsIgnoreCase(k) && !"Content-Type".equalsIgnoreCase(k)) conn.setRequestProperty(k, h.optString(k));
                    }
                }
                httpConns.put(id, conn);
                byte[] data = (body == null ? "{}" : body).getBytes(StandardCharsets.UTF_8);
                conn.setDoOutput(true);
                conn.setFixedLengthStreamingMode(data.length);
                OutputStream os = conn.getOutputStream();
                os.write(data);
                os.close();
                int code = conn.getResponseCode();
                if (code >= 400) {
                    String err = readAll(conn.getErrorStream());
                    if (!aborted.contains(id)) {
                        js("window.__nativeHttpError&&window.__nativeHttpError(" + JSONObject.quote(id) + "," + JSONObject.quote("HTTP " + code + ": " + err) + ")");
                    }
                    return;
                }
                BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8));
                String line;
                while ((line = br.readLine()) != null) {
                    if (aborted.contains(id)) break;
                    js("window.__nativeHttpChunk&&window.__nativeHttpChunk(" + JSONObject.quote(id) + "," + JSONObject.quote(line + "\n") + ")");
                }
                br.close();
                if (!aborted.contains(id)) {
                    js("window.__nativeHttpDone&&window.__nativeHttpDone(" + JSONObject.quote(id) + "," + code + ",\"\")");
                }
            } catch (Exception e) {
                if (!aborted.contains(id)) {
                    try {
                        js("window.__nativeHttpError&&window.__nativeHttpError(" + JSONObject.quote(id) + "," + JSONObject.quote(String.valueOf(e.getMessage())) + ")");
                    } catch (Exception ignored) {}
                }
            } finally {
                if (conn != null) { try { conn.disconnect(); } catch (Exception ignored) {} }
                httpConns.remove(id);
                aborted.remove(id);
            }
        });
    }

    private String readAll(InputStream is) {
        if (is == null) return "";
        try {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
            is.close();
            return new String(bos.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_CAMERA) handleCameraResult(resultCode);
        else if (requestCode == REQ_GALLERY) handleGalleryResult(data);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_AUDIO) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (granted) startRecognition(pendingListenLang);
            else handleSpeechError("permission");
        }
    }

    @Override
    public void onBackPressed() {
        if (webView == null) { super.onBackPressed(); return; }
        webView.evaluateJavascript("(window.__nativeBack&&window.__nativeBack())?true:false", value -> {
            if ("true".equals(value)) return;
            try { MainActivity.super.onBackPressed(); } catch (Exception ignored) {}
        });
    }

    @Override
    protected void onDestroy() {
        try { if (tts != null) { tts.stop(); tts.shutdown(); } } catch (Exception ignored) {}
        try { if (recognizer != null) { recognizer.cancel(); recognizer.destroy(); } } catch (Exception ignored) {}
        for (HttpURLConnection c : httpConns.values()) { try { c.disconnect(); } catch (Exception ignored) {} }
        httpConns.clear();
        io.shutdownNow();
        if (webView != null) {
            try { webView.removeJavascriptInterface("ZuzoNative"); webView.destroy(); } catch (Exception ignored) {}
        }
        super.onDestroy();
    }

    public class Bridge {
        @JavascriptInterface
        public void speak(final String text, final String lang, final float rate) {
            mainHandler.post(() -> {
                if (tts == null || !ttsReady) {
                    ttsEvent("error", "");
                    return;
                }
                try {
                    String l = lang == null ? "" : lang.toLowerCase(Locale.US);
                    Locale locale = l.startsWith("fa") ? new Locale("fa", "IR") : (l.startsWith("en") ? Locale.US : Locale.getDefault());
                    int res = tts.setLanguage(locale);
                    if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                        tts.setLanguage(Locale.US);
                    }
                    float r = Math.max(0.5f, Math.min(1.8f, rate <= 0 ? 1.0f : rate));
                    tts.setSpeechRate(r);
                    String id = "u" + uttSeq.incrementAndGet();
                    tts.speak(text == null ? "" : text, TextToSpeech.QUEUE_ADD, null, id);
                } catch (Exception e) {
                    ttsEvent("error", "");
                }
            });
        }

        @JavascriptInterface
        public void stopSpeak() {
            mainHandler.post(() -> {
                try { if (tts != null) tts.stop(); } catch (Exception ignored) {}
                ttsEvent("stopped", "");
            });
        }

        @JavascriptInterface
        public void startListening(final String lang) {
            pendingListenLang = lang == null || lang.isEmpty() ? "fa-IR" : lang;
            mainHandler.post(() -> {
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_AUDIO);
                } else {
                    startRecognition(pendingListenLang);
                }
            });
        }

        @JavascriptInterface
        public void stopListening() {
            mainHandler.post(() -> {
                try { if (recognizer != null) recognizer.stopListening(); } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void cancelListening() {
            mainHandler.post(() -> {
                recognizing = false;
                try { if (recognizer != null) recognizer.cancel(); } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void pickImage(final String source) {
            mainHandler.post(() -> {
                try {
                    if ("camera".equals(source)) {
                        Intent take = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        File dir = new File(getCacheDir(), "camera");
                        if (!dir.exists()) dir.mkdirs();
                        File f = new File(dir, "capture_" + System.currentTimeMillis() + ".jpg");
                        Uri uri = ZuzoFileProvider.getUriForFile(MainActivity.this, f);
                        pendingCameraUri = uri;
                        take.putExtra(MediaStore.EXTRA_OUTPUT, uri);
                        take.setClipData(ClipData.newRawUri("zuzo_capture", uri));
                        take.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivityForResult(take, REQ_CAMERA);
                    } else {
                        Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        pick.addCategory(Intent.CATEGORY_OPENABLE);
                        pick.setType("image/*");
                        pick.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivityForResult(pick, REQ_GALLERY);
                    }
                } catch (Exception e) {
                    try {
                        JSONObject o = new JSONObject();
                        o.put("error", String.valueOf(e.getMessage()));
                        js("window.__nativeImage&&window.__nativeImage(" + o.toString() + ")");
                    } catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public void httpRequest(String id, String method, String url, String headersJson, String body) {
            runHttpRequest(id, method, url, headersJson, body);
        }

        @JavascriptInterface
        public void httpStream(String id, String url, String headersJson, String body) {
            runHttpStream(id, url, headersJson, body);
        }

        @JavascriptInterface
        public void httpAbort(String id) {
            aborted.add(id);
            HttpURLConnection c = httpConns.remove(id);
            if (c != null) { try { c.disconnect(); } catch (Exception ignored) {} }
        }

        @JavascriptInterface
        public void copyText(final String text) {
            mainHandler.post(() -> {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Zuzo", text == null ? "" : text));
                    toastInternal("کپی شد");
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void shareText(final String text) {
            mainHandler.post(() -> shareTextInternal(text));
        }

        @JavascriptInterface
        public void shareImage(final String dataUrl, final String text) {
            mainHandler.post(() -> shareImageInternal(dataUrl, text));
        }

        @JavascriptInterface
        public void vibrate(final int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                int d = Math.max(8, Math.min(80, ms));
                if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(d, VibrationEffect.DEFAULT_AMPLITUDE));
                else v.vibrate(d);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void toast(final String text) {
            toastInternal(text);
        }

        @JavascriptInterface
        public void setStatusBar(final String colorHex, final boolean darkIcons) {
            mainHandler.post(() -> applySystemBars(colorHex, darkIcons));
        }

        @JavascriptInterface
        public void setSystemBars(final String colorHex, final boolean darkIcons) {
            mainHandler.post(() -> applySystemBars(colorHex, darkIcons));
        }

        @JavascriptInterface
        public String getInsets() {
            return insetsJson();
        }

        @JavascriptInterface
        public String getDeviceInfo() {
            try {
                JSONObject o = new JSONObject();
                o.put("model", Build.MODEL);
                o.put("manufacturer", Build.MANUFACTURER);
                o.put("android", Build.VERSION.RELEASE);
                o.put("sdk", Build.VERSION.SDK_INT);
                o.put("version", "1.3.9");
                return o.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void exitApp() {
            mainHandler.post(() -> finish());
        }
    }
}
