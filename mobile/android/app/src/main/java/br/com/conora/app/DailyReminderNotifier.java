package br.com.conora.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/** Builds the daily-reminder notification with the three Conora action buttons. */
public final class DailyReminderNotifier {
  public static final String CHANNEL_ID = "conora_daily_reminder";
  public static final String EXTRA_ACTION = "conora_action_id";

  private DailyReminderNotifier() {}

  public static void show(Context context, RemoteMessage message) {
    Map<String, String> data = message.getData();
    String actions = data != null ? data.get("actions") : "daily_reminder";
    boolean withSnooze = !"daily_reminder_nosnooze".equals(actions);

    String title = message.getNotification() != null ? message.getNotification().getTitle() : "Conora";
    String body = message.getNotification() != null ? message.getNotification().getBody() : "";
    if (title == null) title = "Conora";
    if (body == null) body = "";

    ensureChannel(context);

    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }

    Intent open = new Intent(context, MainActivity.class);
    open.setAction(Intent.ACTION_VIEW);
    open.putExtra("google.message_id", message.getMessageId());
    if (data != null) {
      for (Map.Entry<String, String> entry : data.entrySet()) {
        open.putExtra(entry.getKey(), entry.getValue());
      }
    }
    open.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    PendingIntent content = PendingIntent.getActivity(context, 1001, open, flags);

    NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
        .setSmallIcon(R.drawable.ic_stat_conora)
        .setColor(ContextCompat.getColor(context, R.color.notification_color))
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
        .setAutoCancel(true)
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setContentIntent(content)
        .addAction(0, "Não gastei nada hoje", actionIntent(context, "day_zero", 1002, flags))
        .addAction(0, "Lançar agora", actionIntent(context, "launch_entry", 1003, flags));

    if (withSnooze) {
      builder.addAction(0, "Lembrar mais tarde", actionIntent(context, "snooze", 1004, flags));
    }

    int id = message.getMessageId() != null ? message.getMessageId().hashCode() : (int) System.currentTimeMillis();
    NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
    if (manager != null) {
      manager.notify(id, builder.build());
    }
  }

  private static PendingIntent actionIntent(Context context, String actionId, int requestCode, int flags) {
    Intent intent = new Intent(context, MainActivity.class);
    intent.setAction(Intent.ACTION_VIEW);
    intent.setData(Uri.parse("conora://push-action/" + actionId));
    intent.putExtra(EXTRA_ACTION, actionId);
    intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    return PendingIntent.getActivity(context, requestCode, intent, flags);
  }

  private static void ensureChannel(Context context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return;
    }
    NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
    if (manager == null || manager.getNotificationChannel(CHANNEL_ID) != null) {
      return;
    }
    NotificationChannel channel = new NotificationChannel(
        CHANNEL_ID,
        "Lembrete diário",
        NotificationManager.IMPORTANCE_HIGH);
    channel.setDescription("Lembrete para lançar o dia no Conora");
    manager.createNotificationChannel(channel);
  }
}
