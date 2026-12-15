import { beforeEach, describe, expect, it, vi } from 'vitest'

const checkPermissions = vi.fn()
const requestPermissions = vi.fn()
const register = vi.fn()
const addListener = vi.fn()
const registerToken = vi.fn()
const activate = vi.fn()
const getPermissionStatus = vi.fn()
const getPlatform = vi.fn(() => 'android')

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: vi.fn(() => true),
    getPlatform: (...args: unknown[]) => getPlatform(...args),
  },
  registerPlugin: vi.fn(() => ({
    requestPermission: vi.fn(async () => ({ receive: 'granted', authorizationStatus: 2 })),
    getPermissionStatus: (...args: unknown[]) => getPermissionStatus(...args),
    activate: (...args: unknown[]) => activate(...args),
  })),
}))

vi.mock('@capacitor/push-notifications', () => ({
  PushNotifications: {
    checkPermissions,
    requestPermissions,
    register,
    addListener,
  },
}))

vi.mock('../api/client', () => ({
  getAccessToken: vi.fn(() => 'access-token'),
}))

vi.mock('../api/finance/pushApi', () => ({
  pushApi: {
    registerToken: (...args: unknown[]) => registerToken(...args),
    unregisterToken: vi.fn(async () => undefined),
  },
}))

const isIosApp = vi.fn(() => false)

vi.mock('./platform', () => ({
  isNativeApp: vi.fn(() => true),
  isIosApp: (...args: unknown[]) => isIosApp(...args),
  isAndroidApp: vi.fn(() => true),
}))

describe('pushNotifications', () => {
  const memory = new Map<string, string>()

  beforeEach(() => {
    vi.resetModules()
    isIosApp.mockReturnValue(false)
    memory.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value)
      },
      removeItem: (key: string) => {
        memory.delete(key)
      },
      clear: () => memory.clear(),
    })
    checkPermissions.mockReset()
    requestPermissions.mockReset()
    register.mockReset()
    addListener.mockReset()
    registerToken.mockReset()
    activate.mockReset()
    getPermissionStatus.mockReset()
    getPlatform.mockReset()
    getPlatform.mockReturnValue('android')
    activate.mockResolvedValue({
      receive: 'granted',
      authorizationStatus: 2,
      token: 'abcdefghijklmnopqrstuvwxyz0123456789',
    })
    getPermissionStatus.mockResolvedValue({ receive: 'prompt', authorizationStatus: 0 })
    registerToken.mockResolvedValue({
      id: '1',
      token: 'abcdefghijklmnopqrstuvwxyz',
      platform: 'android',
      lastSeenAt: new Date().toISOString(),
    })
    let registrationCb: ((payload: { value: string }) => void) | null = null
    addListener.mockImplementation(async (event: string, cb: (payload: { value: string }) => void) => {
      if (event === 'registration') {
        registrationCb = cb
      }
      return { remove: vi.fn(async () => undefined) }
    })
    register.mockImplementation(async () => {
      registrationCb?.({ value: 'abcdefghijklmnopqrstuvwxyz0123456789' })
    })
  })

  it('does not register token when permission is denied', async () => {
    activate.mockResolvedValue({ receive: 'denied', authorizationStatus: 1, token: null })
    const { ensurePushRegistration } = await import('./pushNotifications')

    await expect(ensurePushRegistration()).resolves.toBe('denied')
    expect(activate).toHaveBeenCalled()
    expect(register).not.toHaveBeenCalled()
    expect(registerToken).not.toHaveBeenCalled()
  })

  it('keeps only the attention list as a push destination', async () => {
    const { pushRouteFromData } = await import('./pushNotifications')
    expect(pushRouteFromData({ route: '/atencao?competenceYm=2026-11' })).toBe(
      '/atencao?competenceYm=2026-11',
    )
    expect(pushRouteFromData({ route: '/plano' })).toBe('/plano')
    expect(pushRouteFromData({ route: '/raio-x?competenceYm=2026-11' })).toBe(
      '/raio-x?competenceYm=2026-11',
    )
    expect(pushRouteFromData({ route: '/feedbacks?aberto=abc' })).toBe('/feedbacks?aberto=abc')
    expect(pushRouteFromData({ route: '/lancamentos' })).toBeNull()
    expect(pushRouteFromData(undefined)).toBeNull()
  })

  it('on Android uses ConoraPush.activate then registers the FCM token', async () => {
    const { ensurePushRegistration } = await import('./pushNotifications')
    await expect(ensurePushRegistration()).resolves.toBe('registered')
    expect(activate).toHaveBeenCalled()
    expect(requestPermissions).not.toHaveBeenCalled()
    expect(register).not.toHaveBeenCalled()
    expect(registerToken).toHaveBeenCalled()
  })

  it('syncs token without asking when permission already granted', async () => {
    getPermissionStatus.mockResolvedValue({ receive: 'granted', authorizationStatus: 2 })

    const { syncPushRegistration } = await import('./pushNotifications')
    await expect(syncPushRegistration()).resolves.toBe('registered')
    expect(getPermissionStatus).toHaveBeenCalled()
    expect(activate).toHaveBeenCalled()
    expect(requestPermissions).not.toHaveBeenCalled()
    expect(register).not.toHaveBeenCalled()
    expect(registerToken).toHaveBeenCalled()
  })

  it('skips sync when permission was never asked', async () => {
    getPermissionStatus.mockResolvedValue({ receive: 'prompt', authorizationStatus: 0 })

    const { syncPushRegistration } = await import('./pushNotifications')
    await expect(syncPushRegistration()).resolves.toBe('skipped')
    expect(activate).not.toHaveBeenCalled()
    expect(register).not.toHaveBeenCalled()
  })

  it('on iOS sync still uses Capacitor register when permission granted', async () => {
    getPlatform.mockReturnValue('ios')
    isIosApp.mockReturnValue(true)
    checkPermissions.mockResolvedValue({ receive: 'granted' })

    const { syncPushRegistration } = await import('./pushNotifications')
    await expect(syncPushRegistration()).resolves.toBe('registered')
    expect(activate).not.toHaveBeenCalled()
    expect(register).toHaveBeenCalled()
    expect(registerToken).toHaveBeenCalled()
  })

  it('on iOS registers the native FCM token without Capacitor register()', async () => {
    isIosApp.mockReturnValue(true)
    const { ensurePushRegistration } = await import('./pushNotifications')
    await expect(ensurePushRegistration()).resolves.toBe('registered')
    expect(register).not.toHaveBeenCalled()
    expect(registerToken).toHaveBeenCalled()
  })
})
