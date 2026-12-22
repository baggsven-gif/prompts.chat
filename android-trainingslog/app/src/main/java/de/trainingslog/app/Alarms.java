package de.trainingslog.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * Pausen-Alarm und Trainings-Erinnerungen. Läuft komplett auf dem Gerät.
 * Empfängt die eigenen Wecker sowie BOOT_COMPLETED und MY_PACKAGE_REPLACED,
 * weil Android Wecker nach Neustart und Update verwirft.
 */
public class Alarms extends BroadcastReceiver {

    static final String ACTION_REST = "de.trainingslog.app.REST_OVER";
    static final String ACTION_REMIND = "de.trainingslog.app.REMIND";
    private static final String CH_REST = "rest";
    private static final String CH_RUN = "rest-running";
    private static final String CH_REMIND = "remind";
    private static final int ID_REST = 1;
    private static final int ID_RUN = 2;
    private static final int ID_REMIND = 3;
    private static final String PREFS = "alarms";

    /** Solange die App sichtbar ist, meldet sich die Oberfläche selbst. */
    static volatile boolean visible = false;

    @Override
    public void onReceive(Context c, Intent intent) {
        String a = intent.getAction();
        if (ACTION_REST.equals(a)) {
            manager(c).cancel(ID_RUN);
            String label = prefs(c).getString("restLabel", "");
            prefs(c).edit().remove("restEnd").apply();
            if (!visible) {
                show(c, ID_REST, build(c, CH_REST, "Pause vorbei", label.isEmpty() ? "Nächster Satz" : "Nächster Satz: " + label)
                        .setCategory(Notification.CATEGORY_ALARM).setTimeoutAfter(5 * 60_000L));
            }
        } else if (ACTION_REMIND.equals(a)) {
            remindNow(c);
            scheduleReminder(c);
        } else if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) {
            scheduleReminder(c);
        }
    }

    // ---------- Pause ----------

    static void startRest(Context c, long end, String label) {
        prefs(c).edit().putLong("restEnd", end).putString("restLabel", label == null ? "" : label).apply();
        manager(c).cancel(ID_REST);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = self(c, ACTION_REST, 1);
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
            // setAlarmClock kommt auch im Doze-Modus sekundengenau.
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(end, open(c)), pi);
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, end, pi);
        }
    }

    static void stopRest(Context c) {
        prefs(c).edit().remove("restEnd").apply();
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(self(c, ACTION_REST, 1));
        manager(c).cancel(ID_RUN);
        manager(c).cancel(ID_REST);
    }

    /** Beim Verlassen der App läuft die Restzeit als stille Benachrichtigung mit. */
    static void onHidden(Context c) {
        visible = false;
        long end = prefs(c).getLong("restEnd", 0);
        if (end > System.currentTimeMillis()) {
            show(c, ID_RUN, build(c, CH_RUN, "Pause läuft", prefs(c).getString("restLabel", ""))
                    .setWhen(end).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
                    .setOngoing(true).setTimeoutAfter(end - System.currentTimeMillis() + 2000));
        }
    }

    static void onVisible(Context c) {
        visible = true;
        manager(c).cancel(ID_RUN);
        manager(c).cancel(ID_REST);
        manager(c).cancel(ID_REMIND);
    }

    // ---------- Erinnerung ----------

    static void setReminder(Context c, String json) {
        if (json.equals(prefs(c).getString("remind", ""))) return;
        prefs(c).edit().putString("remind", json).apply();
        scheduleReminder(c);
    }

    private static void scheduleReminder(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = self(c, ACTION_REMIND, 2);
        am.cancel(pi);
        long at = nextReminder(prefs(c).getString("remind", ""), Calendar.getInstance());
        if (at > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    /** Nächster Termin in Millisekunden oder 0. days: 1 = Montag … 7 = Sonntag. */
    static long nextReminder(String json, Calendar now) {
        try {
            JSONObject o = new JSONObject(json);
            JSONArray days = o.getJSONArray("days");
            if (!o.optBoolean("on") || days.length() == 0) return 0;
            String[] hm = o.getString("time").split(":");
            for (int add = 0; add <= 7; add++) {
                Calendar t = (Calendar) now.clone();
                t.add(Calendar.DAY_OF_MONTH, add);
                t.set(Calendar.HOUR_OF_DAY, Integer.parseInt(hm[0]));
                t.set(Calendar.MINUTE, Integer.parseInt(hm[1]));
                t.set(Calendar.SECOND, 0);
                t.set(Calendar.MILLISECOND, 0);
                int wd = (t.get(Calendar.DAY_OF_WEEK) + 5) % 7 + 1;
                boolean match = false;
                for (int i = 0; i < days.length(); i++) match |= days.getInt(i) == wd;
                if (match && t.getTimeInMillis() > now.getTimeInMillis() + 1000) return t.getTimeInMillis();
            }
        } catch (Exception ignored) {
        }
        return 0;
    }

    private static void remindNow(Context c) {
        try {
            JSONObject o = new JSONObject(prefs(c).getString("remind", ""));
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(new Date());
            // Heute schon trainiert oder gerade in der App: nicht stören.
            if (!o.optBoolean("on") || today.equals(o.optString("last")) || visible) return;
            show(c, ID_REMIND, build(c, CH_REMIND, "Heute ist Trainingstag", "Keine Zeit? Die 30-Minuten-Variante zählt genauso."));
        } catch (Exception ignored) {
        }
    }

    // ---------- Hilfen ----------

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static NotificationManager manager(Context c) {
        return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
    }

    static boolean allowed(Context c) {
        return manager(c).areNotificationsEnabled();
    }

    private static PendingIntent self(Context c, String action, int code) {
        return PendingIntent.getBroadcast(c, code, new Intent(c, Alarms.class).setAction(action),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent open(Context c) {
        Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Notification.Builder build(Context c, String channel, String title, String text) {
        return new Notification.Builder(c, channel)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(title)
                .setContentText(text)
                .setContentIntent(open(c))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setAutoCancel(true);
    }

    private static void show(Context c, int id, Notification.Builder b) {
        NotificationManager m = manager(c);
        NotificationChannel rest = new NotificationChannel(CH_REST, "Pause vorbei", NotificationManager.IMPORTANCE_HIGH);
        rest.enableVibration(true);
        rest.setVibrationPattern(new long[]{0, 350, 150, 350, 150, 350});
        rest.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        NotificationChannel run = new NotificationChannel(CH_RUN, "Laufende Pause", NotificationManager.IMPORTANCE_LOW);
        run.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        m.createNotificationChannel(rest);
        m.createNotificationChannel(run);
        m.createNotificationChannel(new NotificationChannel(CH_REMIND, "Trainings-Erinnerung", NotificationManager.IMPORTANCE_DEFAULT));
        m.notify(id, b.build());
    }
}
