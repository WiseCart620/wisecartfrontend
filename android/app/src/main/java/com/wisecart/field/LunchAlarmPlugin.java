package com.wisecart.field;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// popup test build 8
@CapacitorPlugin(name = "LunchAlarm")
public class LunchAlarmPlugin extends Plugin {

    private PendingIntent alarmIntent() {
        Context c = getContext();
        return PendingIntent.getBroadcast(c, 7001, new Intent(c, LunchAlarmReceiver.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @PluginMethod
    public void schedule(PluginCall call) {
        Long at = call.getLong("at");
        if (at == null) { call.reject("at is required"); return; }
        Context c = getContext();
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent show = PendingIntent.getActivity(c, 7002, new Intent(c, MainActivity.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), alarmIntent());   // exact, works in Doze
        call.resolve();
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        Context c = getContext();
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(alarmIntent());
        ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(LunchAlarmReceiver.NOTIF_ID);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {   // stops the ringing notification only
        ((NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE)).cancel(LunchAlarmReceiver.NOTIF_ID);
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        r.put("overlay", Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c));
        boolean fs = true;
        if (Build.VERSION.SDK_INT >= 34) {
            fs = ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).canUseFullScreenIntent();
        }
        r.put("fullScreen", fs);
        r.put("notifications", NotificationManagerCompat.from(c).areNotificationsEnabled());
        call.resolve(r);
    }

    @PluginMethod
    public void version(PluginCall call) {
        try {
            android.content.pm.PackageInfo p = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            long code = Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
            JSObject r = new JSObject();
            r.put("build", code);
            call.resolve(r);
        } catch (Exception e) { call.reject("no version"); }
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) { call.reject("Invalid url"); return; }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        String type = call.getString("type", "overlay");
        Context c = getContext();
        Uri pkg = Uri.parse("package:" + c.getPackageName());
        Intent i;
        if ("fullscreen".equals(type) && Build.VERSION.SDK_INT >= 34) {
            i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, pkg);
        } else {
            i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, pkg);
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(i);
        call.resolve();
    }
}