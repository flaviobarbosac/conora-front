package br.com.conora.app;

import androidx.annotation.NonNull;
import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/**
 * Daily-reminder pushes get native action buttons. Everything else stays on Capacitor's path.
 */
public class ConoraMessagingService extends FirebaseMessagingService {
  @Override
  public void onCreate() {
    super.onCreate();
    ConoraNotificationChannels.ensureAll(this);
  }

  @Override
  public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
    ConoraNotificationChannels.ensureAll(this);
    Map<String, String> data = remoteMessage.getData();
    String actions = data != null ? data.get("actions") : null;
    if ("daily_reminder".equals(actions) || "daily_reminder_nosnooze".equals(actions)) {
      DailyReminderNotifier.show(this, remoteMessage);
      return;
    }
    PushNotificationsPlugin.sendRemoteMessage(remoteMessage);
  }

  @Override
  public void onNewToken(@NonNull String token) {
    PushNotificationsPlugin.onNewToken(token);
  }
}
