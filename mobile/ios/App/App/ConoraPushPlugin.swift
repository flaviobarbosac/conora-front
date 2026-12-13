import Foundation
import UIKit
import UserNotifications
import Capacitor

/// Asks iOS for notification permission via UNUserNotificationCenter directly.
/// Capacitor PushNotifications.requestPermissions was not showing the system dialog
/// on some TestFlight installs (Conora missing under Settings → Notifications).
@objc(ConoraPushPlugin)
public class ConoraPushPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ConoraPushPlugin"
    public let jsName = "ConoraPush"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "requestPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getPermissionStatus", returnType: CAPPluginReturnPromise)
    ]

    @objc func getPermissionStatus(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            call.resolve(Self.payload(from: settings.authorizationStatus))
        }
    }

    @objc func requestPermission(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            let status = settings.authorizationStatus
            if status == .authorized || status == .provisional || status == .ephemeral {
                DispatchQueue.main.async {
                    UIApplication.shared.registerForRemoteNotifications()
                }
                call.resolve(Self.payload(from: status))
                return
            }

            // Always request — this creates the Settings → Notifications entry.
            UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, error in
                DispatchQueue.main.async {
                    if granted {
                        UIApplication.shared.registerForRemoteNotifications()
                    }
                    if let error {
                        call.reject(error.localizedDescription)
                        return
                    }
                    let receive = granted ? "granted" : "denied"
                    call.resolve([
                        "receive": receive,
                        "authorizationStatus": granted ? UNAuthorizationStatus.authorized.rawValue : UNAuthorizationStatus.denied.rawValue
                    ])
                }
            }
        }
    }

    private static func payload(from status: UNAuthorizationStatus) -> [String: Any] {
        let receive: String
        switch status {
        case .authorized, .provisional, .ephemeral:
            receive = "granted"
        case .denied:
            receive = "denied"
        case .notDetermined:
            receive = "prompt"
        @unknown default:
            receive = "prompt"
        }
        return [
            "receive": receive,
            "authorizationStatus": status.rawValue
        ]
    }
}
