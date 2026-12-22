package de.trainingslog.app;

import android.annotation.TargetApi;
import android.content.Context;
import android.content.pm.PackageManager;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.InsertRecordsResponse;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.RecordIdFilter;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.ExerciseSessionRecord;
import android.health.connect.datatypes.ExerciseSessionType;
import android.health.connect.datatypes.Metadata;
import android.health.connect.datatypes.Record;
import android.health.connect.datatypes.WeightRecord;
import android.health.connect.datatypes.units.Mass;
import android.os.Build;
import android.os.OutcomeReceiver;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/**
 * Abgleich mit Health Connect über die in Android 14 eingebaute Schnittstelle.
 * Schreibt Trainingseinheiten und Körpergewicht, liest Körpergewicht anderer Apps.
 */
@TargetApi(34)
final class Health {
    static final String W_SESSION = "android.permission.health.WRITE_EXERCISE";
    static final String W_WEIGHT = "android.permission.health.WRITE_WEIGHT";
    static final String R_WEIGHT = "android.permission.health.READ_WEIGHT";
    static final String[] ALL = {W_SESSION, W_WEIGHT, R_WEIGHT};

    private Health() { }

    static boolean available(Context c) {
        return Build.VERSION.SDK_INT >= 34 && c.getSystemService(HealthConnectManager.class) != null;
    }

    private static boolean has(Context c, String p) {
        return c.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED;
    }

    static String state(Context c) {
        boolean a = available(c);
        return "{\"avail\":" + a + ",\"sdk\":" + Build.VERSION.SDK_INT + ",\"s\":" + (a && has(c, W_SESSION))
                + ",\"w\":" + (a && has(c, W_WEIGHT)) + ",\"r\":" + (a && has(c, R_WEIGHT)) + "}";
    }

    private static final class Wait<T> extends CompletableFuture<T> implements OutcomeReceiver<T, HealthConnectException> {
        @Override public void onResult(T r) { complete(r); }

        @Override public void onError(HealthConnectException e) { completeExceptionally(e); }

        T done() throws Exception { return get(30, TimeUnit.SECONDS); }
    }

    /**
     * job: {up:[{id,t:"w"|"s",ver,at,kg | a,b,title,notes}], del:[{id,t}], read:bool}.
     * Blockiert, darf nicht auf dem Hauptthread laufen. Ergebnis: {ok:[id], gone:[id], weights:[{at,kg}], err}.
     */
    static String sync(Context c, String job) {
        JSONObject out = new JSONObject();
        JSONArray ok = new JSONArray(), gone = new JSONArray(), weights = new JSONArray();
        String err = "";
        try {
            JSONObject in = new JSONObject(job);
            HealthConnectManager hc = c.getSystemService(HealthConnectManager.class);
            ZoneId zone = ZoneId.systemDefault();
            for (String t : new String[]{"w", "s"}) {
                if (!has(c, t.equals("w") ? W_WEIGHT : W_SESSION)) continue;
                try {
                    List<RecordIdFilter> del = new ArrayList<>();
                    List<String> delIds = new ArrayList<>();
                    JSONArray d = in.getJSONArray("del");
                    for (int i = 0; i < d.length(); i++) {
                        JSONObject o = d.getJSONObject(i);
                        if (!t.equals(o.getString("t"))) continue;
                        delIds.add(o.getString("id"));
                        del.add(RecordIdFilter.fromClientRecordId(
                                t.equals("w") ? WeightRecord.class : ExerciseSessionRecord.class, o.getString("id")));
                    }
                    if (!del.isEmpty()) {
                        Wait<Void> w = new Wait<>();
                        hc.deleteRecords(del, Runnable::run, w);
                        w.done();
                        for (String x : delIds) gone.put(x);
                    }
                    List<Record> up = new ArrayList<>();
                    List<String> upIds = new ArrayList<>();
                    JSONArray u = in.getJSONArray("up");
                    for (int i = 0; i < u.length(); i++) {
                        JSONObject o = u.getJSONObject(i);
                        if (!t.equals(o.getString("t"))) continue;
                        Metadata m = new Metadata.Builder().setClientRecordId(o.getString("id"))
                                .setClientRecordVersion(o.getLong("ver")).build();
                        if (t.equals("w")) {
                            Instant at = Instant.ofEpochMilli(Math.min(o.getLong("at"), System.currentTimeMillis()));
                            up.add(new WeightRecord.Builder(m, at, Mass.fromGrams(o.getDouble("kg") * 1000))
                                    .setZoneOffset(zone.getRules().getOffset(at)).build());
                        } else {
                            Instant a = Instant.ofEpochMilli(o.getLong("a")), b = Instant.ofEpochMilli(o.getLong("b"));
                            up.add(new ExerciseSessionRecord.Builder(m, a, b,
                                    ExerciseSessionType.EXERCISE_SESSION_TYPE_STRENGTH_TRAINING)
                                    .setStartZoneOffset(zone.getRules().getOffset(a))
                                    .setEndZoneOffset(zone.getRules().getOffset(b))
                                    .setTitle(o.getString("title")).setNotes(o.optString("notes")).build());
                        }
                        upIds.add(o.getString("id"));
                    }
                    for (int i = 0; i < up.size(); i += 200) {
                        int to = Math.min(up.size(), i + 200);
                        Wait<InsertRecordsResponse> w = new Wait<>();
                        hc.insertRecords(up.subList(i, to), Runnable::run, w);
                        w.done();
                        for (int j = i; j < to; j++) ok.put(upIds.get(j));
                    }
                } catch (Exception e) {
                    err = String.valueOf(e.getMessage());
                }
            }
            if (in.optBoolean("read") && has(c, R_WEIGHT)) {
                Wait<ReadRecordsResponse<WeightRecord>> w = new Wait<>();
                Instant now = Instant.now();
                hc.readRecords(new ReadRecordsRequestUsingFilters.Builder<>(WeightRecord.class)
                        .setTimeRangeFilter(new TimeInstantRangeFilter.Builder()
                                .setStartTime(now.minus(Duration.ofDays(30))).setEndTime(now).build())
                        .setPageSize(1000).setAscending(true).build(), Runnable::run, w);
                for (WeightRecord r : w.done().getRecords()) {
                    if (c.getPackageName().equals(r.getMetadata().getDataOrigin().getPackageName())) continue;
                    weights.put(new JSONObject().put("at", r.getTime().toEpochMilli())
                            .put("kg", Math.round(r.getWeight().getInGrams() / 100) / 10.0));
                }
            }
        } catch (Exception e) {
            err = String.valueOf(e.getMessage());
        }
        try {
            out.put("ok", ok).put("gone", gone).put("weights", weights).put("err", err);
        } catch (org.json.JSONException ignored) {
            // Nur feste Schlüssel, kann nicht auftreten.
        }
        return out.toString();
    }

    /** Löscht alle Trainings und Gewichte, die diese App geschrieben hat. Fremde Einträge sind tabu. */
    static boolean wipe(Context c) {
        HealthConnectManager hc = c.getSystemService(HealthConnectManager.class);
        TimeInstantRangeFilter all = new TimeInstantRangeFilter.Builder()
                .setStartTime(Instant.EPOCH).setEndTime(Instant.now().plus(Duration.ofDays(1))).build();
        try {
            if (has(c, W_WEIGHT)) { Wait<Void> w = new Wait<>(); hc.deleteRecords(WeightRecord.class, all, Runnable::run, w); w.done(); }
            if (has(c, W_SESSION)) { Wait<Void> w = new Wait<>(); hc.deleteRecords(ExerciseSessionRecord.class, all, Runnable::run, w); w.done(); }
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
