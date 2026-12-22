package de.trainingslog.app;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * Hüllt die Trainingslog-Oberfläche (assets/index.html) in eine WebView.
 * Die Daten liegen als JSON in den privaten App-Dateien (state.json) und
 * zusätzlich im localStorage der WebView.
 */
public class MainActivity extends Activity {

    private static final int REQ_EXPORT = 11;
    private static final int REQ_IMPORT = 12;
    private static final int REQ_NOTIFY = 13;
    private static final int REQ_CAMERA = 14;
    private static final int REQ_PICK = 15;
    private static final int REQ_ZIP = 16;
    private static final int REQ_HEALTH = 17;
    private static final String STATE_FILE = "state.json";

    private WebView web;
    private FrameLayout root;
    private String pendingExport;
    private String pendingKind;
    private boolean showPrivacy;
    private static long lastGone;
    /** Bilder und Health Connect arbeiten nacheinander im Hintergrund. */
    private final java.util.concurrent.ExecutorService work = java.util.concurrent.Executors.newSingleThreadExecutor();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        showPrivacy = isPrivacy(getIntent());

        root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        // Inhalte nicht unter Status- und Navigationsleiste zeichnen.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int top, bottom, left, right;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                top = i.top; bottom = i.bottom; left = i.left; right = i.right;
            } else {
                top = insets.getSystemWindowInsetTop();
                bottom = insets.getSystemWindowInsetBottom();
                left = insets.getSystemWindowInsetLeft();
                right = insets.getSystemWindowInsetRight();
            }
            v.setPadding(left, top, right, bottom);
            return insets;
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        applyFontScale();
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith("file:///android_asset/");
            }

            /** Android darf den Anzeigeprozess beenden, etwa bei wenig Speicher. Dann neu laden statt abzustürzen. */
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                long now = android.os.SystemClock.elapsedRealtime();
                if (lastGone > 0 && now - lastGone < 15000) return false; // keine Endlosschleife
                lastGone = now;
                root.removeView(view);
                view.destroy();
                recreate();
                return true;
            }
        });

        applySystemBars(isSystemDark());
        web.loadUrl("file:///android_asset/index.html");
    }

    /** Health Connect verlinkt aus seinem Rechte-Dialog auf die Datenschutzhinweise der App. */
    private static boolean isPrivacy(Intent i) {
        return i != null && "android.intent.action.VIEW_PERMISSION_USAGE".equals(i.getAction());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (isPrivacy(intent)) js("window.onPrivacy && window.onPrivacy()");
    }

    @Override
    protected void onDestroy() {
        work.shutdown();
        super.onDestroy();
    }

    private void js(String code) {
        runOnUiThread(() -> web.evaluateJavascript(code, null));
    }

    private void say(String text) {
        runOnUiThread(() -> Toast.makeText(this, text, Toast.LENGTH_LONG).show());
    }

    /** Schriftgröße folgt der Systemeinstellung. */
    private void applyFontScale() {
        float f = getResources().getConfiguration().fontScale;
        web.getSettings().setTextZoom(Math.round(100 * Math.max(0.85f, Math.min(2f, f))));
    }

    private boolean isSystemDark() {
        int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES;
    }

    @SuppressWarnings("deprecation")
    private void applySystemBars(boolean dark) {
        int bg = dark ? Color.parseColor("#0F1513") : Color.parseColor("#EDF0EE");
        root.setBackgroundColor(bg);
        web.setBackgroundColor(bg);
        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(bg);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(dark ? 0 : mask, mask);
            }
        } else {
            int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
            if (!dark) f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            getWindow().getDecorView().setSystemUiVisibility(f);
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applyFontScale();
        web.evaluateJavascript("window.onSystemTheme && window.onSystemTheme(" + isSystemDark() + ")", null);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.handleBack ? window.handleBack() : false", value -> {
            if (!"true".equals(value)) MainActivity.super.onBackPressed();
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("window.flushSave && window.flushSave()", null);
        Alarms.onHidden(this);
    }

    @Override
    protected void onResume() {
        super.onResume();
        Alarms.onVisible(this);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_HEALTH) js("window.onHealthPerm && window.onHealthPerm()");
        if (requestCode == REQ_NOTIFY) web.evaluateJavascript("window.onNotifyResult && window.onNotifyResult()", null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_CAMERA) {
            if (resultCode == RESULT_OK) addPhoto(CaptureProvider.URI, true);
            else Photos.capture(this).delete();
            return;
        }
        if (resultCode != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (requestCode == REQ_PICK) {
            addPhoto(uri, false);
        } else if (requestCode == REQ_ZIP) {
            work.execute(() -> {
                try (OutputStream os = getContentResolver().openOutputStream(uri, "wt")) {
                    Photos.zip(this, os, new Bridge().load());
                    say("Datei gespeichert");
                    js("window.onExported && window.onExported('json')");
                } catch (Exception e) {
                    say("Speichern fehlgeschlagen");
                }
            });
        } else if (requestCode == REQ_EXPORT && pendingExport != null) {
            try (OutputStream os = getContentResolver().openOutputStream(uri, "wt")) {
                os.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                Toast.makeText(this, "Datei gespeichert", Toast.LENGTH_SHORT).show();
                web.evaluateJavascript("window.onExported && window.onExported(" + jsString(pendingKind) + ")", null);
            } catch (Exception e) {
                Toast.makeText(this, "Speichern fehlgeschlagen", Toast.LENGTH_LONG).show();
            }
            pendingExport = null;
        } else if (requestCode == REQ_IMPORT) {
            work.execute(() -> {
                try (InputStream is = new java.io.BufferedInputStream(getContentResolver().openInputStream(uri))) {
                    is.mark(4);
                    boolean zip = is.read() == 'P' && is.read() == 'K';
                    is.reset();
                    String text;
                    if (zip) {
                        text = Photos.unzip(this, is);
                    } else {
                        ByteArrayOutputStream bo = new ByteArrayOutputStream();
                        Photos.copy(is, bo, 60L * 1024 * 1024);
                        text = bo.toString("UTF-8");
                    }
                    if (text == null) say("Keine Trainingsdaten in der Datei");
                    else js("window.onImportText(" + jsString(text) + ")");
                } catch (Exception e) {
                    say("Datei konnte nicht gelesen werden");
                }
            });
        }
    }

    private void addPhoto(Uri uri, boolean camera) {
        work.execute(() -> {
            try {
                String[] p = Photos.add(this, uri);
                js("window.onPhoto && window.onPhoto('" + p[0] + "','" + (camera ? "" : p[1]) + "')");
            } catch (Exception e) {
                say("Foto konnte nicht gespeichert werden");
            } finally {
                if (camera) Photos.capture(this).delete();
            }
        });
    }

    private static String jsString(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"': b.append("\\\""); break;
                case '\\': b.append("\\\\"); break;
                case '\n': b.append("\\n"); break;
                case '\r': b.append("\\r"); break;
                case '\t': b.append("\\t"); break;
                case ' ': b.append("\\u2028"); break;
                case ' ': b.append("\\u2029"); break;
                default:
                    if (c < 0x20) b.append(String.format(Locale.ROOT, "\\u%04x", (int) c));
                    else b.append(c);
            }
        }
        return b.append('"').toString();
    }

    /** Schnittstelle für index.html (window.AndroidBridge). */
    private class Bridge {
        @JavascriptInterface
        public String load() {
            File f = new File(getFilesDir(), STATE_FILE);
            if (!f.exists()) return "";
            try (InputStream is = new java.io.FileInputStream(f)) {
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
                return bo.toString("UTF-8");
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean save(String json) {
            File tmp = new File(getFilesDir(), STATE_FILE + ".tmp");
            try (FileOutputStream os = new FileOutputStream(tmp)) {
                os.write(json.getBytes(StandardCharsets.UTF_8));
                os.getFD().sync();
            } catch (Exception e) {
                return false;
            }
            return tmp.renameTo(new File(getFilesDir(), STATE_FILE));
        }

        private File named(String name) {
            if (name == null || !name.matches("[a-z0-9][a-z0-9.-]{0,40}\\.json")) return null;
            return new File(getFilesDir(), name);
        }

        @JavascriptInterface
        public String loadNamed(String name) {
            File f = named(name);
            if (f == null || !f.exists()) return "";
            try (InputStream is = new java.io.FileInputStream(f)) {
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
                return bo.toString("UTF-8");
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean saveNamed(String name, String json) {
            File f = named(name);
            if (f == null) return false;
            try (FileOutputStream os = new FileOutputStream(f)) {
                os.write(json.getBytes(StandardCharsets.UTF_8));
                os.getFD().sync();
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean isDark() {
            return isSystemDark();
        }

        @JavascriptInterface
        public void setDark(boolean dark) {
            runOnUiThread(() -> applySystemBars(dark));
        }

        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public void vibrate(int ms) {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            v.vibrate(VibrationEffect.createWaveform(new long[]{0, ms, 150, ms, 150, ms}, -1));
        }

        @JavascriptInterface
        public boolean deleteNamed(String name) {
            File f = named(name);
            return f != null && f.delete();
        }

        @JavascriptInterface
        public void exportText(String name, String mime, String text, String kind) {
            Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType(mime);
            i.putExtra(Intent.EXTRA_TITLE, name);
            runOnUiThread(() -> {
                pendingExport = text;
                pendingKind = kind;
                startActivityForResult(i, REQ_EXPORT);
            });
        }

        @JavascriptInterface
        public void restStart(double end, String label) {
            Alarms.startRest(getApplicationContext(), (long) end, label);
        }

        @JavascriptInterface
        public void restStop() {
            Alarms.stopRest(getApplicationContext());
        }

        @JavascriptInterface
        public void setReminder(String json) {
            Alarms.setReminder(getApplicationContext(), json);
        }

        @JavascriptInterface
        public String notifyState() {
            return Alarms.allowed(getApplicationContext()) ? "granted" : "denied";
        }

        /** Fragt nach dem Recht. Hat der Nutzer es früher abgelehnt, öffnen sich die Einstellungen. */
        @JavascriptInterface
        public void askNotify() {
            runOnUiThread(() -> {
                if (Alarms.allowed(MainActivity.this)) return;
                android.content.SharedPreferences p = getPreferences(MODE_PRIVATE);
                boolean first = !p.getBoolean("askedNotify", false);
                if (Build.VERSION.SDK_INT >= 33 && (first
                        || shouldShowRequestPermissionRationale(android.Manifest.permission.POST_NOTIFICATIONS))) {
                    p.edit().putBoolean("askedNotify", true).apply();
                    requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFY);
                } else {
                    startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                            .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName()));
                }
            });
        }

        @JavascriptInterface
        public void keepOn(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public String photoList() {
            return Photos.list(MainActivity.this);
        }

        @JavascriptInterface
        public String photoGet(String id, int side) {
            return Photos.dataUrl(MainActivity.this, id, side);
        }

        @JavascriptInterface
        public boolean photoDelete(String id) {
            File f = Photos.file(MainActivity.this, id);
            return f != null && f.delete();
        }

        @JavascriptInterface
        public void photoClear() {
            Photos.clear(MainActivity.this);
        }

        @JavascriptInterface
        public void photoTake() {
            Photos.capture(MainActivity.this).delete();
            Intent i = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
            i.putExtra(android.provider.MediaStore.EXTRA_OUTPUT, CaptureProvider.URI);
            i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            start(i, REQ_CAMERA, "Keine Kamera-App gefunden");
        }

        @JavascriptInterface
        public void photoPick() {
            Intent i;
            if (Build.VERSION.SDK_INT >= 33) i = new Intent(android.provider.MediaStore.ACTION_PICK_IMAGES);
            else i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("image/*");
            start(i, REQ_PICK, "Keine Galerie gefunden");
        }

        /** Sichert den gespeicherten Stand (vorher flushSave) mit allen Fotos als ZIP. */
        @JavascriptInterface
        public void exportZip(String name) {
            start(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/zip").putExtra(Intent.EXTRA_TITLE, name), REQ_ZIP, "Speichern nicht möglich");
        }

        private void start(Intent i, int req, String fail) {
            runOnUiThread(() -> {
                try {
                    startActivityForResult(i, req);
                } catch (android.content.ActivityNotFoundException | SecurityException e) {
                    say(fail);
                }
            });
        }

        @JavascriptInterface
        public String healthState() {
            return Health.state(MainActivity.this);
        }

        @JavascriptInterface
        public void healthAsk() {
            if (Health.available(MainActivity.this)) runOnUiThread(() -> requestPermissions(Health.ALL, REQ_HEALTH));
        }

        /** Rechteseite von Health Connect, falls Android den Dialog nicht mehr zeigt. */
        @JavascriptInterface
        public void healthSettings() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS")
                            .putExtra(Intent.EXTRA_PACKAGE_NAME, getPackageName()));
                } catch (Exception e) {
                    try {
                        startActivity(new Intent("android.health.connect.action.HEALTH_HOME_SETTINGS"));
                    } catch (Exception e2) {
                        say("Bitte in den Android-Einstellungen nach „Health Connect“ suchen");
                    }
                }
            });
        }

        @JavascriptInterface
        public void healthSync(String job) {
            if (!Health.available(MainActivity.this)) return;
            work.execute(() -> js("window.onHealth && window.onHealth("
                    + jsString(Health.sync(getApplicationContext(), job)) + ")"));
        }

        @JavascriptInterface
        public void healthWipe() {
            if (!Health.available(MainActivity.this)) return;
            work.execute(() -> js("window.onHealthWipe && window.onHealthWipe("
                    + Health.wipe(getApplicationContext()) + ")"));
        }

        /** true genau einmal, wenn Health Connect die Datenschutzhinweise öffnen wollte. */
        @JavascriptInterface
        public boolean privacyAsked() {
            boolean p = showPrivacy;
            showPrivacy = false;
            return p;
        }

        @JavascriptInterface
        public void importFile() {
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("*/*");
            runOnUiThread(() -> startActivityForResult(i, REQ_IMPORT));
        }

        @JavascriptInterface
        public void shareText(String text) {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(i, "Teilen")));
        }
    }
}
