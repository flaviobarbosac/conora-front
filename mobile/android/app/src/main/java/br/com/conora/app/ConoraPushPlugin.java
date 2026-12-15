package br.com.conora.app;

import android.Manifest;
import android.os.Build;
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

  @PluginMethod
  public void getPermissionStatus(PluginCall call) {
    call.resolve(permissionPayload());
  }

  @PluginMethod
  public void requestPermission(PluginCall call) {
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
    if (notificationsAlreadyAllowed()) {
      fetchFcmToken(call, permissionPayload());
      return;
    }
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      fetchFcmToken(call, permissionPayload());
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
    fetchFcmToken(call, status);
  }

  private void fetchFcmToken(PluginCall call, JSObject status) {
    final String receive = status.getString("receive", "denied");
    final int authorizationStatus = status.has("authorizationStatus")
        ? status.optInt("authorizationStatus", 0)
        : 0;
    FirebaseMessaging.getInstance()
        .getToken()
        .addOnCompleteListener(
            task -> {
              JSObject result = new JSObject();
              result.put("receive", receive);
              result.put("authorizationStatus", authorizationStatus);
              if (!task.isSuccessful() || task.getResult() == null || task.getResult().trim().length() < 20) {
                result.put("token", (String) null);
                Exception err = task.getException();
                result.put(
                    "tokenError",
                    err != null && err.getMessage() != null ? err.getMessage() : "fcm-token-failed");
                call.resolve(result);
                return;
              }
              result.put("token", task.getResult().trim());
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
