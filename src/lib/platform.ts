import { Capacitor } from '@capacitor/core'

export type AppPlatform = 'Web' | 'iOS' | 'Android'

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform()
}

export function isIosApp(): boolean {
  return Capacitor.getPlatform() === 'ios'
}

export function isAndroidApp(): boolean {
  return Capacitor.getPlatform() === 'android'
}

/** Phone app, mobile browser, or a coarse touch viewport. Desktop web stays false. */
export function isMobileDevice(): boolean {
  if (isNativeApp()) return true
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false
  const phoneUa = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  const phoneViewport = window.matchMedia('(max-width: 844px) and (pointer: coarse)').matches
  return phoneUa || phoneViewport
}

/** Platform label stored with user feedback (Web / iOS / Android). */
export function getAppPlatform(): AppPlatform {
  if (isIosApp()) return 'iOS'
  if (isAndroidApp()) return 'Android'
  return 'Web'
}
