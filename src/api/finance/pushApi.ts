import { apiFetch } from '../client'
import { json } from './helpers'

export type PushPlatform = 'ios' | 'android' | 'web'

export type PushTokenResponse = {
  id: string
  token: string
  platform: PushPlatform
  lastSeenAt: string
}

export const pushApi = {
  registerToken: (token: string, platform: PushPlatform) =>
    apiFetch<PushTokenResponse>('/push/tokens', json('POST', { token, platform })),
  unregisterToken: (token: string) =>
    apiFetch<void>('/push/tokens/unregister', json('POST', { token })),
  status: () => apiFetch<{ configured: boolean }>('/push/status'),
  touchOpened: (timeZoneId?: string | null) =>
    apiFetch<void>('/push/opened', json('POST', { timeZoneId: timeZoneId ?? Intl.DateTimeFormat().resolvedOptions().timeZone })),
  markPermissionExplained: () => apiFetch<void>('/push/permission-explained', json('POST', {})),
  markDayZero: () => apiFetch<void>('/push/day-zero', json('POST', {})),
  snoozeDaily: () => apiFetch<void>('/push/snooze-daily', json('POST', {})),
  restartFromZero: () => apiFetch<void>('/push/restart-from-zero', json('POST', {})),
  setPriorTracking: (answer: 'spreadsheet' | 'other_app' | 'none') =>
    apiFetch<void>('/push/prior-tracking', json('POST', { answer })),
}
