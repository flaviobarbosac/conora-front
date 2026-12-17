import { App } from '@capacitor/app'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { pushApi, type PushPlatform } from '../api/finance/pushApi'
import { getAccessToken } from '../api/client'
import { isIosApp, isNativeApp } from './platform'

type ConoraPushNative = {
  requestPermission: () => Promise<{ receive: string; authorizationStatus: number }>
  getPermissionStatus: () => Promise<{ receive: string; authorizationStatus: number }>
  activate: () => Promise<{
    receive: string
    authorizationStatus: number
    token?: string | null
    tokenError?: string
  }>
}

const ConoraPush = registerPlugin<ConoraPushNative>('ConoraPush')

const TOKEN_KEY = 'conora.pushToken'
const REGISTER_TIMEOUT_MS = 12_000

type PushPlugin = typeof import('@capacitor/push-notifications').PushNotifications

let started = false
let registrationHandle: { remove: () => Promise<void> } | null = null
let errorHandle: { remove: () => Promise<void> } | null = null
let lastDeviceToken: string | null = null
let pendingToken:
  | { resolve: (token: string) => void; reject: (error: Error) => void }
  | null = null

function platformForApi(): PushPlatform {
  const platform = Capacitor.getPlatform()
  if (platform === 'ios') return 'ios'
  if (platform === 'android') return 'android'
  return 'web'
}

async function loadPlugin(): Promise<PushPlugin | null> {
  if (!isNativeApp()) return null
  const mod = await import('@capacitor/push-notifications')
  return mod.PushNotifications
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(label)), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error instanceof Error ? error : new Error(String(error)))
      },
    )
  })
}

async function registerDailyReminderActions(PushNotifications: PushPlugin): Promise<void> {
  const register = (PushNotifications as PushPlugin & {
    registerActionTypes?: (options: {
      types: Array<{
        id: string
        actions: Array<{ id: string; title: string; foreground?: boolean; destructive?: boolean }>
      }>
    }) => Promise<void>
  }).registerActionTypes
  if (!register) return

  const dayZero = { id: 'day_zero', title: 'Não gastei nada hoje', foreground: false }
  const launch = { id: 'launch_entry', title: 'Lançar agora', foreground: true }
  const snooze = { id: 'snooze', title: 'Lembrar mais tarde', foreground: false }
  try {
    await register({
      types: [
        { id: 'DAILY_REMINDER', actions: [dayZero, launch, snooze] },
        { id: 'DAILY_REMINDER_NOSNOOZE', actions: [dayZero, launch] },
      ],
    })
  } catch {
    // Action buttons are best-effort; token registration must still proceed.
  }
}

async function attachListeners(PushNotifications: PushPlugin): Promise<void> {
  if (started) return
  started = true

  registrationHandle = await PushNotifications.addListener('registration', (event) => {
    lastDeviceToken = event.value
    void persistToken(event.value).then((ok) => {
      if (ok) {
        pendingToken?.resolve(event.value)
        pendingToken = null
      } else {
        pendingToken?.reject(new Error('token-persist-failed'))
        pendingToken = null
      }
    })
  })

  errorHandle = await PushNotifications.addListener('registrationError', () => {
    pendingToken?.reject(new Error('registration-error'))
    pendingToken = null
  })
}

async function persistToken(token: string): Promise<boolean> {
  const trimmed = token.trim()
  if (trimmed.length < 20 || !getAccessToken()) return false

  try {
    await pushApi.registerToken(trimmed, platformForApi())
    localStorage.setItem(TOKEN_KEY, trimmed)
    return true
  } catch {
    return false
  }
}

async function waitForDeviceToken(): Promise<string> {
  const existing = localStorage.getItem(TOKEN_KEY)
  if (existing && existing.length >= 20) {
    return existing
  }

  if (lastDeviceToken && lastDeviceToken.trim().length >= 20) {
    const ok = await persistToken(lastDeviceToken)
    if (ok) return lastDeviceToken
  }

  return withTimeout(
    new Promise<string>((resolve, reject) => {
      pendingToken = { resolve, reject }
    }),
    REGISTER_TIMEOUT_MS,
    'push-timeout',
  )
}

async function registerWhenGranted(PushNotifications: PushPlugin): Promise<'registered' | 'failed'> {
  try {
    await registerDailyReminderActions(PushNotifications)
    await attachListeners(PushNotifications)
    const tokenWait = waitForDeviceToken()
    await withTimeout(PushNotifications.register(), REGISTER_TIMEOUT_MS, 'push-register-timeout')
    await tokenWait
    return 'registered'
  } catch {
    pendingToken = null
    return 'failed'
  }
}

/**
 * Re-registers FCM/APNs when the OS already granted permission.
 * Safe on every login: never opens the system prompt.
 */
export async function syncPushRegistration(): Promise<'registered' | 'denied' | 'skipped' | 'failed'> {
  if (!isNativeApp() || !getAccessToken()) {
    return 'skipped'
  }

  try {
    // Android: same native activate() as ensurePushRegistration (no Capacitor register hang).
    // Does not prompt — skipped unless permission is already granted.
    if (Capacitor.getPlatform() === 'android') {
      const status = await ConoraPush.getPermissionStatus()
      if (status.receive === 'denied') return 'denied'
      if (status.receive !== 'granted') return 'skipped'
      const native = await withTimeout(ConoraPush.activate(), 18_000, 'android-sync-activate-timeout')
      if (native.receive !== 'granted') {
        return native.receive === 'denied' ? 'denied' : 'skipped'
      }
      const token = typeof native.token === 'string' ? native.token.trim() : ''
      if (token.length < 20) return 'failed'
      const ok = await persistToken(token)
      return ok ? 'registered' : 'failed'
    }

    const PushNotifications = await loadPlugin()
    if (!PushNotifications) return 'skipped'

    const permission = await PushNotifications.checkPermissions()
    if (permission.receive !== 'granted') {
      return permission.receive === 'denied' ? 'denied' : 'skipped'
    }

    return await registerWhenGranted(PushNotifications)
  } catch {
    return 'failed'
  }
}

export async function ensurePushRegistration(): Promise<'registered' | 'denied' | 'skipped' | 'failed'> {
  if (!isNativeApp() || !getAccessToken()) {
    return 'skipped'
  }

  try {
    // iOS + Android: native ConoraPush.activate() returns the FCM token directly.
    // Capacitor PushNotifications.register() can hang waiting for the registration listener.
    // iOS Swift plugin is unchanged; Android uses ConoraPushPlugin with the same JS contract.
    if (isIosApp() || Capacitor.getPlatform() === 'android') {
      const label = isIosApp() ? 'ios-activate-timeout' : 'android-activate-timeout'
      const native = await withTimeout(ConoraPush.activate(), 18_000, label)
      if (native.receive !== 'granted') {
        return 'denied'
      }
      const token = typeof native.token === 'string' ? native.token.trim() : ''
      if (token.length < 20) {
        return 'failed'
      }
      const ok = await persistToken(token)
      return ok ? 'registered' : 'failed'
    }

    const PushNotifications = await loadPlugin()
    if (!PushNotifications) return 'skipped'

    const permission = await withTimeout(
      PushNotifications.requestPermissions(),
      REGISTER_TIMEOUT_MS,
      'android-permission-timeout',
    )
    if (permission.receive !== 'granted') {
      return 'denied'
    }

    return await registerWhenGranted(PushNotifications)
  } catch {
    return 'failed'
  }
}

/** Soft-unregister on logout when we still have a stored token. */
/** Routes a push may open. Anything else is ignored. */
export function pushRouteFromData(data: Record<string, unknown> | null | undefined): string | null {
  const route = data?.route
  if (typeof route !== 'string') {
    return null
  }
  if (
    route === '/plano' ||
    route === '/atencao' ||
    route.startsWith('/atencao?') ||
    route === '/raio-x' ||
    route.startsWith('/raio-x?') ||
    route === '/feedbacks' ||
    route.startsWith('/feedbacks?aberto=') ||
    route === '/lancamentos/novo' ||
    route.startsWith('/lancamentos/') ||
    route === '/diagnostico' ||
    route === '/orcamento' ||
    route.startsWith('/orcamento?') ||
    route === '/membros' ||
    route === '/configuracoes' ||
    route.startsWith('/configuracoes?') ||
    route === '/categorias' ||
    route.startsWith('/categorias?') ||
    route === '/jornada/como-controlava'
  ) {
    return route
  }
  return null
}

function handlePushActionId(actionId: string, onRoute: (route: string) => void): boolean {
  if (actionId === 'day_zero' || actionId === 'nao_gastei') {
    void pushApi.markDayZero()
    return true
  }
  if (actionId === 'snooze' || actionId === 'lembrar_depois') {
    void pushApi.snoozeDaily()
    return true
  }
  if (actionId === 'launch_entry' || actionId === 'lancar_agora') {
    onRoute('/lancamentos/novo')
    return true
  }
  return false
}

/** Android daily-reminder buttons open conora://push-action/{id}. */
function actionIdFromPushDeepLink(url: string): string | null {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'conora:') return null
    if (parsed.host !== 'push-action') return null
    const id = parsed.pathname.replace(/^\//, '').trim()
    return id.length > 0 ? id : null
  } catch {
    return null
  }
}

/** Opens the right route / runs day-zero / snooze when the user taps a push or action button. */
export function listenPushOpens(onRoute: (route: string) => void): () => void {
  if (!isNativeApp()) {
    return () => undefined
  }

  let removed = false
  let handle: { remove: () => Promise<void> } | null = null
  void loadPlugin().then(async (PushNotifications) => {
    if (!PushNotifications || removed) {
      return
    }
    handle = await PushNotifications.addListener('pushNotificationActionPerformed', (event) => {
      const actionId = String(event.actionId ?? '')
      if (handlePushActionId(actionId, onRoute)) {
        return
      }
      const route = pushRouteFromData(event.notification.data)
      if (route) {
        onRoute(route)
      }
    })
  })

  const deepLink = App.addListener('appUrlOpen', (event) => {
    const actionId = actionIdFromPushDeepLink(event.url)
    if (actionId) {
      handlePushActionId(actionId, onRoute)
    }
  })

  void App.getLaunchUrl().then((launch) => {
    if (!launch?.url || removed) return
    const actionId = actionIdFromPushDeepLink(launch.url)
    if (actionId) {
      handlePushActionId(actionId, onRoute)
    }
  })

  return () => {
    removed = true
    void handle?.remove()
    void deepLink.then((listener) => listener.remove())
  }
}

export async function clearPushRegistration(): Promise<void> {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token && getAccessToken()) {
    try {
      await pushApi.unregisterToken(token)
    } catch {
      // ignore
    }
  }
  localStorage.removeItem(TOKEN_KEY)
  lastDeviceToken = null
  pendingToken = null

  if (registrationHandle) {
    await registrationHandle.remove().catch(() => undefined)
    registrationHandle = null
  }
  if (errorHandle) {
    await errorHandle.remove().catch(() => undefined)
    errorHandle = null
  }
  started = false
}

