package br.com.conora.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;

/**
 * Ensures Android 8+ channels exist before FCM / local notifications are shown.
 * Default channel id must match the Firebase meta-data in AndroidManifest.
 */
public final class ConoraNotificationChannels {
  /** Default FCM / general pushes (high importance). */
  public static final String DEFAULT_ID = "conora_push";
  /** Daily reminder with action buttons (also used by DailyReminderNotifier). */
  public static final String DAILY_REMINDER_ID = DailyReminderNotifier.CHANNEL_ID;

  private ConoraNotificationChannels() {}

  public static void ensureAll(Context context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || context == null) {
      return;
    }
    NotificationManager manager =
        (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
    if (manager == null) {
      return;
    }
    ensure(manager, DEFAULT_ID, "Avisos do Conora", "Lembretes, resumos e avisos do Conora");
    ensure(manager, DAILY_REMINDER_ID, "Lembrete diário", "Lembrete para lançar o dia no Conora");
  }

  private static void ensure(
      NotificationManager manager, String id, String name, String description) {
    if (manager.getNotificationChannel(id) != null) {
      return;
    }
    NotificationChannel channel =
        new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
    channel.setDescription(description);
    channel.enableVibration(true);
    manager.createNotificationChannel(channel);
  }
}
