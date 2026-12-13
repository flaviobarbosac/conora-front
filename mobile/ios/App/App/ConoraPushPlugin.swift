import Foundation
import UIKit
import UserNotifications
import Capacitor
import FirebaseMessaging

/// Asks iOS for notification permission and returns the FCM token directly.
/// Bypasses Capacitor PushNotifications.register(), which timed out on TestFlight
/// even after permission was handled.
@objc(ConoraPushPlugin)
public class ConoraPushPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ConoraPushPlugin"
    public let jsName = "ConoraPush"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "requestPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getPermissionStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "activate", returnType: CAPPluginReturnPromise)
    ]

    @objc func getPermissionStatus(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            call.resolve(Self.payload(from: settings.authorizationStatus))
        }
    }

    @objc func requestPermission(_ call: CAPPluginCall) {
        Self.ensureAuthorization { receive, status, errorMessage in
            if let errorMessage {
                call.reject(errorMessage)
                return
            }
            call.resolve([
                "receive": receive,
                "authorizationStatus": status
            ])
        }
    }

    /// Permission + FCM token in one step for Settings / onboarding.
    @objc func activate(_ call: CAPPluginCall) {
        Self.ensureAuthorization { receive, status, errorMessage in
            if let errorMessage {
                call.reject(errorMessage)
                return
            }
            if receive != "granted" {
                call.resolve([
                    "receive": receive,
                    "authorizationStatus": status,
                    "token": NSNull()
                ])
                return
            }

            Self.fetchFcmToken(timeoutSeconds: 12) { token, tokenError in
                if let token, !token.isEmpty {
                    call.resolve([
                        "receive": "granted",
                        "authorizationStatus": status,
                        "token": token
                    ])
                    return
                }
                call.resolve([
                    "receive": "granted",
                    "authorizationStatus": status,
                    "token": NSNull(),
                    "tokenError": tokenError ?? "fcm-token-timeout"
                ])
            }
        }
    }

    private static func ensureAuthorization(
        completion: @escaping (_ receive: String, _ status: Int, _ errorMessage: String?) -> Void
    ) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            let status = settings.authorizationStatus
            if status == .authorized || status == .provisional || status == .ephemeral {
                DispatchQueue.main.async {
                    UIApplication.shared.registerForRemoteNotifications()
                }
                let payload = Self.payload(from: status)
                completion(payload["receive"] as? String ?? "granted", status.rawValue, nil)
                return
            }

            if status == .denied {
                completion("denied", status.rawValue, nil)
                return
            }

            DispatchQueue.main.async {
                UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, error in
                    DispatchQueue.main.async {
                        if granted {
                            UIApplication.shared.registerForRemoteNotifications()
                        }
                        if let error {
                            completion("denied", UNAuthorizationStatus.denied.rawValue, error.localizedDescription)
                            return
                        }
                        completion(
                            granted ? "granted" : "denied",
                            granted ? UNAuthorizationStatus.authorized.rawValue : UNAuthorizationStatus.denied.rawValue,
                            nil
                        )
                    }
                }
            }
        }
    }

    private static func fetchFcmToken(timeoutSeconds: TimeInterval, completion: @escaping (String?, String?) -> Void) {
        DispatchQueue.main.async {
            UIApplication.shared.registerForRemoteNotifications()
        }

        let deadline = Date().addingTimeInterval(timeoutSeconds)
        func attempt() {
            Messaging.messaging().token { token, error in
                if let token, token.count >= 20 {
                    completion(token, nil)
                    return
                }
                if Date() >= deadline {
                    completion(nil, error?.localizedDescription ?? "fcm-token-timeout")
                    return
                }
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) {
                    attempt()
                }
            }
        }

        // Give APNs a moment to deliver the device token into Firebase Messaging.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
            attempt()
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
