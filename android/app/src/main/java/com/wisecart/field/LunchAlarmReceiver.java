package com.wisecart.field;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;

public class LunchAlarmReceiver extends BroadcastReceiver {
    public static final String CHANNEL = "lunch-alarm-native-v1";
    public static final int NOTIF_ID = 91001;
    public static final long RING_MS = 2 * 60 * 1000L;   // rings for 2 minutes, then cancels itself

    @Override
    public void onReceive(Context ctx, Intent in) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        Uri sound = Uri.parse("android.resource://" + ctx.getPackageName() + "/raw/lunch_alarm");
        long[] pattern = new long[]{0, 400, 200, 400, 200, 400};
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Lunch alarm", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Rings when your lunch break is almost over");
            ch.setSound(sound, new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            ch.enableVibration(true);
            ch.setVibrationPattern(pattern);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        open.putExtra("lunchAlarm", true);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
                .setSmallIcon(ctx.getApplicationInfo().icon)
                .setContentTitle("Lunch break ending")
                .setContentText("5 minutes or less left. Time in now.")
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .setFullScreenIntent(pi, true)
                .setTimeoutAfter(RING_MS)
                .setVibrate(pattern)
                .setSound(sound, AudioManager.STREAM_ALARM);
        Notification n = b.build();
        n.flags |= Notification.FLAG_INSISTENT;          // sound and vibration repeat until cancelled
        nm.notify(NOTIF_ID, n);

        // with "Display over other apps" allowed, the app can be brought up even while the phone is in use
        if (Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx)) {
            try { ctx.startActivity(open); } catch (Exception ignored) { }
        }
    }
}