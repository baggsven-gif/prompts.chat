package de.trainingslog.app;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * Gerätetest ohne Zusatzbibliotheken für Fotos und Health Connect (Android 14+).
 * Schreibt und löscht echte Einträge dieser App, deshalb nur auf einem Emulator starten:
 *
 *   ./gradlew assembleDebug assembleDebugAndroidTest
 *   adb install app-debug.apk; adb install app-debug-androidTest.apk
 *   adb shell pm grant de.trainingslog.app android.permission.health.WRITE_WEIGHT   (ebenso WRITE_EXERCISE, READ_WEIGHT)
 *   adb shell am instrument -w de.trainingslog.app.test/de.trainingslog.app.SelfTest
 */
public class SelfTest extends Instrumentation {
    private final StringBuilder log = new StringBuilder("\n");
    private boolean good = true;

    @Override public void onCreate(Bundle args) { super.onCreate(args); start(); }

    private void ok(boolean c, String what) {
        log.append(c ? "OK   " : "FAIL ").append(what).append('\n');
        good &= c;
    }

    @Override
    public void onStart() {
        super.onStart();
        Context c = getTargetContext();
        try { photos(c); } catch (Throwable t) { ok(false, "Fotos: " + t); }
        try { health(c); } catch (Throwable t) { ok(false, "Health: " + t); }
        Bundle b = new Bundle();
        b.putString(REPORT_KEY_STREAMRESULT, log.append(good ? "ALLES OK" : "FEHLER").append('\n').toString());
        finish(good ? Activity.RESULT_OK : Activity.RESULT_CANCELED, b);
    }

    /** Querbild 2400 x 1800, links rot, rechts blau, EXIF sagt: um 90 Grad gedreht. */
    private void photos(Context c) throws Exception {
        Photos.clear(c);
        Bitmap b = Bitmap.createBitmap(2400, 1800, Bitmap.Config.ARGB_8888);
        b.eraseColor(Color.BLUE);
        int[] red = new int[1200 * 1800];
        java.util.Arrays.fill(red, Color.RED);
        b.setPixels(red, 0, 1200, 0, 0, 1200, 1800);
        try (OutputStream os = c.getContentResolver().openOutputStream(CaptureProvider.URI, "w")) {
            b.compress(Bitmap.CompressFormat.JPEG, 90, os);
        }
        ExifInterface ex = new ExifInterface(Photos.capture(c).getPath());
        ex.setAttribute(ExifInterface.TAG_ORIENTATION, "6");
        ex.setAttribute(ExifInterface.TAG_DATETIME_ORIGINAL, "2026:01:05 08:00:00");
        ex.setAttribute(ExifInterface.TAG_GPS_LATITUDE, "52/1,0/1,0/1");
        ex.setAttribute(ExifInterface.TAG_GPS_LATITUDE_REF, "N");
        ex.saveAttributes();
        String[] p = Photos.add(c, CaptureProvider.URI);
        File f = Photos.file(c, p[0]);
        Bitmap r = BitmapFactory.decodeFile(f.getPath());
        ok(r.getWidth() == 1200 && r.getHeight() == 1600, "Foto gedreht und verkleinert: " + r.getWidth() + " x " + r.getHeight());
        ok(Color.red(r.getPixel(600, 100)) > 200 && Color.blue(r.getPixel(600, 1500)) > 200, "Oben ist oben");
        ok("2026-01-05".equals(p[1]), "Aufnahmedatum " + p[1]);
        ok(new ExifInterface(f.getPath()).getAttribute(ExifInterface.TAG_GPS_LATITUDE) == null, "Aufnahmeort entfernt");
        ok(Photos.list(c).equals("[\"" + p[0] + "\"]"), "Liste " + Photos.list(c));
        String url = Photos.dataUrl(c, p[0], 320);
        byte[] jpg = Base64.decode(url.substring(url.indexOf(',') + 1), Base64.DEFAULT);
        ok(BitmapFactory.decodeByteArray(jpg, 0, jpg.length) != null && jpg.length < 60000, "Vorschau " + jpg.length + " Bytes");
        ok(Photos.file(c, "../state") == null, "Fremde Pfade abgelehnt");

        ByteArrayOutputStream zip = new ByteArrayOutputStream();
        Photos.zip(c, zip, "{\"logs\":{}}");
        long size = f.length();
        Photos.clear(c);
        String json = Photos.unzip(c, new ByteArrayInputStream(zip.toByteArray()));
        ok("{\"logs\":{}}".equals(json) && f.length() == size, "ZIP hin und zurück, " + size + " Bytes");
        boolean refused = false;
        File txt = new File(c.getCacheDir(), "kein-bild.txt");
        try (FileOutputStream os = new FileOutputStream(txt)) { os.write("Text".getBytes()); }
        try { Photos.add(c, Uri.fromFile(txt)); } catch (java.io.IOException e) { refused = true; }
        ok(refused && Photos.list(c).equals("[\"" + p[0] + "\"]"), "Datei ohne Bild abgelehnt");
        txt.delete();
        Photos.clear(c);
    }

    private JSONObject sync(Context c, String up, String del) throws Exception {
        return new JSONObject(Health.sync(c, "{\"up\":[" + up + "],\"del\":[" + del + "],\"read\":true}"));
    }

    private void health(Context c) throws Exception {
        ok(new JSONObject(Health.state(c)).toString().equals("{\"avail\":true,\"sdk\":" + android.os.Build.VERSION.SDK_INT
                + ",\"s\":true,\"w\":true,\"r\":true}"), "Zustand " + Health.state(c));
        long now = System.currentTimeMillis();
        String w = "{\"id\":\"w-test\",\"t\":\"w\",\"ver\":%d,\"at\":" + (now - 3600000) + ",\"kg\":%s}";
        String s = "{\"id\":\"s-test\",\"t\":\"s\",\"ver\":1,\"a\":" + (now - 7200000) + ",\"b\":" + (now - 3600000)
                + ",\"title\":\"Krafttraining: Test\",\"notes\":\"Woche 1\"}";
        JSONObject r = sync(c, String.format(java.util.Locale.ROOT, w, 1, "80.4") + "," + s, "");
        JSONArray ids = r.getJSONArray("ok");
        ok(ids.length() == 2 && r.getString("err").isEmpty(), "Gewicht und Training geschrieben: " + r);
        ok(count(c, 80.4) == 1, "Gewicht steht dort");
        ok(r.getJSONArray("weights").length() == 0, "Eigene Gewichte werden nicht zurückgelesen");
        r = sync(c, String.format(java.util.Locale.ROOT, w, 2, "79.9"), "");
        ok(count(c, 79.9) == 1 && count(c, 80.4) == 0, "Änderung ersetzt statt zu verdoppeln " + r.getString("err"));
        r = sync(c, "", "{\"id\":\"w-test\",\"t\":\"w\"},{\"id\":\"gibt-es-nicht\",\"t\":\"w\"}");
        ok(count(c, 79.9) == 0 && r.getJSONArray("gone").length() == 2, "Löschen, auch von Unbekanntem: " + r);
        r = sync(c, String.format(java.util.Locale.ROOT, w, 3, "81"), "");
        ok(count(c, 81) == 1, "Nach dem Löschen wieder schreibbar " + r.getString("err"));
        ok(Health.wipe(c) && count(c, 81) == 0, "Alles Eigene gelöscht");
    }

    /** Eigene Gewichte mit diesem Wert, direkt aus Health Connect. */
    private int count(Context c, double kg) throws Exception {
        java.util.concurrent.CompletableFuture<Integer> f = new java.util.concurrent.CompletableFuture<>();
        java.time.Instant now = java.time.Instant.now();
        c.getSystemService(android.health.connect.HealthConnectManager.class).readRecords(
                new android.health.connect.ReadRecordsRequestUsingFilters.Builder<>(android.health.connect.datatypes.WeightRecord.class)
                        .setTimeRangeFilter(new android.health.connect.TimeInstantRangeFilter.Builder()
                                .setStartTime(now.minusSeconds(86400)).setEndTime(now).build()).build(),
                Runnable::run, new android.os.OutcomeReceiver<android.health.connect.ReadRecordsResponse<android.health.connect.datatypes.WeightRecord>, android.health.connect.HealthConnectException>() {
                    @Override public void onResult(android.health.connect.ReadRecordsResponse<android.health.connect.datatypes.WeightRecord> r) {
                        int n = 0;
                        for (android.health.connect.datatypes.WeightRecord x : r.getRecords()) if (Math.abs(x.getWeight().getInGrams() - kg * 1000) < 1) n++;
                        f.complete(n);
                    }

                    @Override public void onError(android.health.connect.HealthConnectException e) { f.completeExceptionally(e); }
                });
        return f.get(60, java.util.concurrent.TimeUnit.SECONDS);
    }
}
