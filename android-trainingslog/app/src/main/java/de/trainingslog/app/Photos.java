package de.trainingslog.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/**
 * Fortschrittsfotos im privaten App-Speicher (files/photos/&lt;Zeitstempel&gt;.jpg).
 * Sie erscheinen nicht in der Galerie. Beim Speichern wird neu kodiert, dabei
 * fallen Metadaten wie der Aufnahmeort weg.
 */
final class Photos {
    private static final int MAX_SIDE = 1600;
    private static final long MAX_ENTRY = 60L * 1024 * 1024;

    private Photos() { }

    static File dir(Context c) {
        File d = new File(c.getFilesDir(), "photos");
        d.mkdirs();
        return d;
    }

    /** Zieldatei der Kamera, nur für die Dauer der Aufnahme. */
    static File capture(Context c) {
        File d = new File(c.getCacheDir(), "capture");
        d.mkdirs();
        return new File(d, "foto.jpg");
    }

    static File file(Context c, String id) {
        return id != null && id.matches("\\d{10,16}") ? new File(dir(c), id + ".jpg") : null;
    }

    static String list(Context c) {
        String[] n = dir(c).list((d, name) -> name.matches("\\d{10,16}\\.jpg"));
        if (n == null) return "[]";
        Arrays.sort(n);
        StringBuilder b = new StringBuilder("[");
        for (String x : n) b.append(b.length() > 1 ? "," : "").append('"').append(x, 0, x.length() - 4).append('"');
        return b.append(']').toString();
    }

    /** Ergebnis: {id, Datum JJJJ-MM-TT oder ""}. */
    static String[] add(Context c, Uri uri) throws IOException {
        File tmp = File.createTempFile("foto", null, c.getCacheDir());
        try {
            try (InputStream is = c.getContentResolver().openInputStream(uri); OutputStream os = new FileOutputStream(tmp)) {
                if (is == null) throw new IOException("leer");
                copy(is, os, Long.MAX_VALUE);
            }
            int turn = 0;
            boolean flip = false;
            String date = "";
            try {
                ExifInterface ex = new ExifInterface(tmp.getPath());
                switch (ex.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
                    case ExifInterface.ORIENTATION_FLIP_HORIZONTAL: flip = true; break;
                    case ExifInterface.ORIENTATION_ROTATE_180: turn = 180; break;
                    case ExifInterface.ORIENTATION_FLIP_VERTICAL: turn = 180; flip = true; break;
                    case ExifInterface.ORIENTATION_TRANSPOSE: turn = 90; flip = true; break;
                    case ExifInterface.ORIENTATION_ROTATE_90: turn = 90; break;
                    case ExifInterface.ORIENTATION_TRANSVERSE: turn = 270; flip = true; break;
                    case ExifInterface.ORIENTATION_ROTATE_270: turn = 270; break;
                    default: break;
                }
                String t = ex.getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL);
                if (t == null) t = ex.getAttribute(ExifInterface.TAG_DATETIME);
                if (t != null && t.matches("\\d{4}:\\d{2}:\\d{2}.*")) date = t.substring(0, 10).replace(':', '-');
            } catch (IOException ignored) {
                // Kein EXIF: ungedreht, ohne Datum.
            }
            Bitmap b = decode(tmp, MAX_SIDE);
            if (b == null) throw new IOException("kein Bild");
            Matrix m = new Matrix();
            float f = Math.min(1f, MAX_SIDE / (float) Math.max(b.getWidth(), b.getHeight()));
            m.postScale(flip ? -f : f, f);
            m.postRotate(turn);
            b = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true);

            long id = System.currentTimeMillis();
            while (file(c, String.valueOf(id)).exists()) id++;
            File part = new File(dir(c), id + ".part");
            try (FileOutputStream os = new FileOutputStream(part)) {
                if (!b.compress(Bitmap.CompressFormat.JPEG, 88, os)) throw new IOException("kodieren");
                os.getFD().sync();
            }
            if (!part.renameTo(file(c, String.valueOf(id)))) throw new IOException("ablegen");
            return new String[]{String.valueOf(id), date};
        } finally {
            tmp.delete();
        }
    }

    private static Bitmap decode(File f, int side) {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(f.getPath(), o);
        int max = Math.max(o.outWidth, o.outHeight);
        if (max <= 0) return null;
        o.inJustDecodeBounds = false;
        o.inSampleSize = 1;
        while (max / (o.inSampleSize * 2) >= side) o.inSampleSize *= 2;
        return BitmapFactory.decodeFile(f.getPath(), o);
    }

    /** Bild als data:-URL. side = 0 liefert die Datei unverändert. */
    static String dataUrl(Context c, String id, int side) {
        File f = file(c, id);
        if (f == null || !f.exists()) return "";
        try {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            if (side > 0) {
                Bitmap b = decode(f, side);
                if (b == null) return "";
                b.compress(Bitmap.CompressFormat.JPEG, 80, bo);
            } else {
                try (InputStream is = new FileInputStream(f)) { copy(is, bo, MAX_ENTRY); }
            }
            return "data:image/jpeg;base64," + Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP);
        } catch (IOException e) {
            return "";
        }
    }

    static void clear(Context c) {
        File[] fs = dir(c).listFiles();
        if (fs != null) for (File f : fs) f.delete();
    }

    /** Komplettsicherung: trainingslog.json plus alle Fotos. */
    static void zip(Context c, OutputStream out, String json) throws IOException {
        try (ZipOutputStream z = new ZipOutputStream(out)) {
            z.putNextEntry(new ZipEntry("trainingslog.json"));
            z.write(json.getBytes(StandardCharsets.UTF_8));
            z.closeEntry();
            z.setLevel(0);
            File[] fs = dir(c).listFiles((d, n) -> n.endsWith(".jpg"));
            if (fs != null) for (File f : fs) {
                z.putNextEntry(new ZipEntry("photos/" + f.getName()));
                try (InputStream is = new FileInputStream(f)) { copy(is, z, Long.MAX_VALUE); }
                z.closeEntry();
            }
        }
    }

    /** Lädt eine Komplettsicherung. Vorhandene Fotos bleiben. Ergebnis ist der JSON-Text oder null. */
    static String unzip(Context c, InputStream in) throws IOException {
        String json = null;
        try (ZipInputStream z = new ZipInputStream(in)) {
            ZipEntry e;
            while ((e = z.getNextEntry()) != null) {
                String n = e.getName();
                if (n.equals("trainingslog.json")) {
                    ByteArrayOutputStream bo = new ByteArrayOutputStream();
                    copy(z, bo, MAX_ENTRY);
                    json = bo.toString("UTF-8");
                } else if (n.matches("photos/\\d{10,16}\\.jpg")) {
                    File f = file(c, n.substring(7, n.length() - 4));
                    if (f.exists()) continue;
                    File part = new File(dir(c), f.getName() + ".part");
                    try (OutputStream os = new FileOutputStream(part)) { copy(z, os, MAX_ENTRY); }
                    BitmapFactory.Options o = new BitmapFactory.Options();
                    o.inJustDecodeBounds = true;
                    BitmapFactory.decodeFile(part.getPath(), o);
                    if (o.outWidth <= 0 || !part.renameTo(f)) part.delete();
                }
            }
        }
        return json;
    }

    static void copy(InputStream is, OutputStream os, long max) throws IOException {
        byte[] buf = new byte[16384];
        int n;
        while ((n = is.read(buf)) > 0) {
            if ((max -= n) < 0) throw new IOException("zu groß");
            os.write(buf, 0, n);
        }
    }
}
