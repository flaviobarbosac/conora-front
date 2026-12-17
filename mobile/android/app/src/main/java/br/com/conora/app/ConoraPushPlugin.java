package br.com.conora.app;

import android.Manifest;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.PermissionState;
import com.google.firebase.messaging.FirebaseMessaging;

/**
 * Android counterpart of iOS ConoraPushPlugin: permission + FCM token in one step.
 * Bypasses Capacitor PushNotifications.register(), which can hang waiting for the
 * registration listener even after POST_NOTIFICATIONS is granted.
 */
@CapacitorPlugin(
    name = "ConoraPush",
    permissions = @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = ConoraPushPlugin.RECEIVE_ALIAS)
)
public class ConoraPushPlugin extends Plugin {
  static final String RECEIVE_ALIAS = "receive";
  private static final int MAX_TOKEN_ATTEMPTS = 3;
  private final Handler mainHandler = new Handler(Looper.getMainLooper());

  @Override
  public void load() {
    ConoraNotificationChannels.ensureAll(getContext());
  }

  @PluginMethod
  public void getPermissionStatus(PluginCall call) {
    call.resolve(permissionPayload());
  }

  @PluginMethod
  public void requestPermission(PluginCall call) {
    ConoraNotificationChannels.ensureAll(getContext());
    if (notificationsAlreadyAllowed()) {
      call.resolve(permissionPayload());
      return;
    }
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      call.resolve(permissionPayload());
      return;
    }
    requestPermissionForAlias(RECEIVE_ALIAS, call, "permissionOnlyCallback");
  }

  /** Permission + FCM token in one step for Settings / onboarding (same contract as iOS). */
  @PluginMethod
  public void activate(PluginCall call) {
    ConoraNotificationChannels.ensureAll(getContext());
    if (notificationsAlreadyAllowed()) {
      fetchFcmToken(call, permissionPayload(), 1);
      return;
    }
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      fetchFcmToken(call, permissionPayload(), 1);
      return;
    }
    requestPermissionForAlias(RECEIVE_ALIAS, call, "activatePermissionCallback");
  }

  @PermissionCallback
  private void permissionOnlyCallback(PluginCall call) {
    call.resolve(permissionPayload());
  }

  @PermissionCallback
  private void activatePermissionCallback(PluginCall call) {
    JSObject status = permissionPayload();
    if (!"granted".equals(status.getString("receive"))) {
      call.resolve(status);
      return;
    }
    fetchFcmToken(call, status, 1);
  }

  /**
   * Fetches the FCM token with up to {@link #MAX_TOKEN_ATTEMPTS} tries and growing delay
   * (0.8s, 1.6s before retries 2 and 3), matching the iOS poll spirit.
   */
  private void fetchFcmToken(PluginCall call, JSObject status, int attempt) {
    final String receive = status.getString("receive", "denied");
    final int authorizationStatus =
        status.has("authorizationStatus") ? status.optInt("authorizationStatus", 0) : 0;

    FirebaseMessaging.getInstance()
        .getToken()
        .addOnCompleteListener(
            task -> {
              String token = null;
              if (task.isSuccessful() && task.getResult() != null) {
                token = task.getResult().trim();
              }
              if (token != null && token.length() >= 20) {
                JSObject result = new JSObject();
                result.put("receive", receive);
                result.put("authorizationStatus", authorizationStatus);
                result.put("token", token);
                call.resolve(result);
                return;
              }

              if (attempt < MAX_TOKEN_ATTEMPTS) {
                long delayMs = 800L * attempt;
                mainHandler.postDelayed(
                    () -> fetchFcmToken(call, status, attempt + 1), delayMs);
                return;
              }

              JSObject result = new JSObject();
              result.put("receive", receive);
              result.put("authorizationStatus", authorizationStatus);
              result.put("token", (String) null);
              Exception err = task.getException();
              result.put(
                  "tokenError",
                  err != null && err.getMessage() != null ? err.getMessage() : "fcm-token-failed");
              call.resolve(result);
            });
  }

  private boolean notificationsAlreadyAllowed() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      return getPermissionState(RECEIVE_ALIAS) == PermissionState.GRANTED;
    }
    return NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
  }

  private JSObject permissionPayload() {
    boolean granted = notificationsAlreadyAllowed();
    boolean denied =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && getPermissionState(RECEIVE_ALIAS) == PermissionState.DENIED;
    JSObject result = new JSObject();
    if (granted) {
      result.put("receive", "granted");
      result.put("authorizationStatus", 2);
    } else if (denied) {
      result.put("receive", "denied");
      result.put("authorizationStatus", 1);
    } else {
      result.put("receive", "prompt");
      result.put("authorizationStatus", 0);
    }
    return result;
  }
}
