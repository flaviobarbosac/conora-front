import { Capacitor } from '@capacitor/core'
import { clearSharedMonth, readSharedClient } from '../lib/consultantSession'
import { markKnownAccount } from '../lib/deviceIdentity'
import { ONBOARDING_PHASE_HEADER, onboardingPhaseHeader } from '../lib/onboardingPhase'

const ACCESS_KEY = 'conora.accessToken'
const REFRESH_KEY = 'conora.refreshToken'
const LEGACY_ACCESS_KEY = 'onra.accessToken'
const LEGACY_REFRESH_KEY = 'onra.refreshToken'

export type AuthResponse = {
  userId: string
  email: string
  accessToken: string
  refreshToken: string
  accessExpiresAtUtc: string
}

function apiBase(): string {
  return import.meta.env.VITE_API_URL ?? ''
}

function migrateLegacyTokens(): void {
  const legacyAccess = localStorage.getItem(LEGACY_ACCESS_KEY)
  if (legacyAccess && !sessionStorage.getItem(ACCESS_KEY)) {
    sessionStorage.setItem(ACCESS_KEY, legacyAccess)
  }
  const legacyRefresh = localStorage.getItem(LEGACY_REFRESH_KEY)
  if (legacyRefresh && !localStorage.getItem(REFRESH_KEY)) {
    localStorage.setItem(REFRESH_KEY, legacyRefresh)
  }
  localStorage.removeItem(LEGACY_ACCESS_KEY)
  localStorage.removeItem(LEGACY_REFRESH_KEY)
  localStorage.removeItem(ACCESS_KEY)
}

migrateLegacyTokens()

export function getAccessToken(): string | null {
  return sessionStorage.getItem(ACCESS_KEY)
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY)
}

function accessTokenClaims(token: string | null): { email?: string; sub?: string; exp?: number } {
  if (!token) {
    return {}
  }

  try {
    const payload = token.split('.')[1]
    if (!payload) {
      return {}
    }

    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { email?: string; sub?: string }
  } catch {
    return {}
  }
}

export function emailFromAccessToken(token: string | null): string {
  return accessTokenClaims(token).email ?? ''
}

/** Conora user id (JWT sub). Sent to the stores as appAccountToken so a purchase stays tied to this login. */
export function userIdFromAccessToken(token: string | null): string {
  return accessTokenClaims(token).sub ?? ''
}

export function persistSession(auth: AuthResponse): void {
  // Access token stays in sessionStorage (cleared with tab; less XSS persistence surface).
  // Refresh stays in localStorage so the session can survive a reload in the same browser profile.
  sessionStorage.setItem(ACCESS_KEY, auth.accessToken)
  localStorage.setItem(REFRESH_KEY, auth.refreshToken)
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(LEGACY_ACCESS_KEY)
  localStorage.removeItem(LEGACY_REFRESH_KEY)
  markKnownAccount()
}

export function clearSession(): void {
  clearSharedMonth()
  sessionStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem(LEGACY_ACCESS_KEY)
  localStorage.removeItem(LEGACY_REFRESH_KEY)
}

export const SESSION_EXPIRED_EVENT = 'conora:session-expired'

function notifySessionExpired(): void {
  clearSession()
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
}

function accessTokenExpired(token: string | null): boolean {
  const exp = accessTokenClaims(token).exp
  if (typeof exp !== 'number') {
    return false
  }
  return exp * 1000 <= Date.now() + 5000
}

async function sessionRejected(response: Response): Promise<boolean> {
  if (response.status === 401) {
    return true
  }
  if (response.status !== 403) {
    return false
  }
  try {
    const payload = (await response.clone().json()) as { title?: string; detail?: string }
    const text = `${payload.detail ?? ''} ${payload.title ?? ''}`
    return /não autenticado|nao autenticado/i.test(text)
  } catch {
    return false
  }
}

type RequestOptions = {
  method?: string
  body?: unknown
  /**
   * true (default): require a session; refresh or throw.
   * false: never send Authorization.
   * 'optional': send token when available; if refresh fails, continue anonymous.
   */
  auth?: boolean | 'optional'
}

export class ApiError extends Error {
  readonly code?: string

  constructor(message: string, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

async function parseError(response: Response): Promise<{ message: string; code?: string }> {
  try {
    const payload = (await response.json()) as {
      title?: string
      detail?: string
      code?: string
      errors?: Record<string, string[]>
    }
    const fieldError = payload.errors ? Object.values(payload.errors).flat().find(Boolean) : undefined
    return {
      message: fieldError ?? payload.detail ?? payload.title ?? response.statusText,
      code: payload.code,
    }
  } catch {
    return { message: response.statusText }
  }
}

let refreshInFlight: Promise<boolean> | null = null

async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight
  }

  refreshInFlight = (async () => {
    const refreshToken = getRefreshToken()
    if (!refreshToken) {
      notifySessionExpired()
      return false
    }

    const response = await fetch(`${apiBase()}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })

    if (!response.ok) {
      notifySessionExpired()
      return false
    }

    const auth = (await response.json()) as AuthResponse
    persistSession(auth)
    return true
  })().finally(() => {
    refreshInFlight = null
  })

  return refreshInFlight
}

/** Rebuilds the access token from the refresh token (native apps after process kill). */
export async function restoreSession(): Promise<boolean> {
  if (getAccessToken()) {
    return true
  }
  if (!getRefreshToken()) {
    return false
  }
  return refreshAccessToken()
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers()
  headers.set('Accept', 'application/json')
  // Lets the API point e-mail links (validation, password reset) back to the app.
  if (Capacitor.isNativePlatform()) {
    headers.set('X-Conora-Client', Capacitor.getPlatform())
  }
  const shared = readSharedClient()
  if (shared) {
    headers.set('X-Conora-Shared-Client', shared.clientId)
    headers.set('X-Conora-Month', shared.competenceYm)
  }
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  const authMode = options.auth === undefined ? true : options.auth

  const send = async (): Promise<Response> => {
    const token = authMode === false ? null : getAccessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    } else {
      headers.delete('Authorization')
    }
    const phase = onboardingPhaseHeader()
    if (phase) headers.set(ONBOARDING_PHASE_HEADER, phase)
    else headers.delete(ONBOARDING_PHASE_HEADER)

    return fetch(`${apiBase()}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  }

  if (authMode !== false && accessTokenExpired(getAccessToken())) {
    const refreshed = await refreshAccessToken()
    if (!refreshed && authMode === true) {
      throw new Error('Sessão expirada.')
    }
  }

  let response = await send()
  if (authMode !== false && (await sessionRejected(response))) {
    const refreshed = await refreshAccessToken()
    if (refreshed) {
      response = await send()
    }
  }

  if (response.status === 204) {
    return undefined as T
  }

  if (!response.ok) {
    const parsed = await parseError(response)
    throw new ApiError(parsed.message, parsed.code)
  }

  return (await response.json()) as T
}

export async function apiFormData<T>(path: string, form: FormData, method = 'POST'): Promise<T> {
  const send = async (): Promise<Response> => {
    const headers = new Headers()
    headers.set('Accept', 'application/json')
    const token = getAccessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    const phase = onboardingPhaseHeader()
    if (phase) headers.set(ONBOARDING_PHASE_HEADER, phase)
    return fetch(`${apiBase()}${path}`, { method, headers, body: form })
  }

  let response = await send()
  if (await sessionRejected(response)) {
    const refreshed = await refreshAccessToken()
    if (refreshed) {
      response = await send()
    }
  }

  if (!response.ok) {
    const parsed = await parseError(response)
    throw new ApiError(parsed.message, parsed.code)
  }

  return (await response.json()) as T
}

export async function apiGetBlob(path: string): Promise<Blob | null> {
  const send = async (): Promise<Response> => {
    const headers = new Headers()
    headers.set('Accept', 'image/*,application/octet-stream')
    const token = getAccessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    return fetch(`${apiBase()}${path}`, { method: 'GET', headers })
  }

  try {
    let response = await send()
    if (await sessionRejected(response)) {
      const refreshed = await refreshAccessToken()
      if (refreshed) {
        response = await send()
      }
    }
    if (response.status === 404 || !response.ok) {
      return null
    }
    return response.blob()
  } catch {
    return null
  }
}

export async function apiPostBlob(path: string, body: unknown, signal?: AbortSignal): Promise<Blob | null> {
  const send = async (): Promise<Response> => {
    const headers = new Headers()
    headers.set('Content-Type', 'application/json')
    const token = getAccessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    return fetch(`${apiBase()}${path}`, { method: 'POST', headers, body: JSON.stringify(body), signal })
  }

  try {
    let response = await send()
    if (await sessionRejected(response)) {
      const refreshed = await refreshAccessToken()
      if (refreshed) {
        response = await send()
      }
    }
    if (response.status === 204 || !response.ok) {
      return null
    }
    return response.blob()
  } catch {
    return null
  }
}

export async function apiBlob(path: string): Promise<{ blob: Blob; fileName: string }> {
  const send = () => {
    const headers = new Headers()
    const token = getAccessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    return fetch(`${apiBase()}${path}`, { headers })
  }

  let response = await send()
  if (await sessionRejected(response)) {
    const refreshed = await refreshAccessToken()
    if (refreshed) {
      response = await send()
    }
  }

  if (!response.ok) {
    const parsed = await parseError(response)
    throw new ApiError(parsed.message, parsed.code)
  }

  const disposition = response.headers.get('Content-Disposition') ?? ''
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)
  return {
    blob: await response.blob(),
    fileName: match?.[1] ? decodeURIComponent(match[1]) : 'conora-export',
  }
}

export const authApi = {
  login: (usuario: string, password: string) =>
    apiFetch<AuthResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { usuario, password },
    }),
  signupDelivery: (email: string) =>
    apiFetch<{ code: string | null; message: string | null }>('/auth/register/delivery', {
      method: 'POST',
      auth: false,
      body: { email },
    }),
  register: (
    name: string,
    email: string,
    cpf: string,
    password: string,
    whatsapp: string,
    channel: 'email' | 'whatsapp',
  ) =>
    apiFetch<AuthResponse>('/auth/register', {
      method: 'POST',
      auth: false,
      body: { name, email, cpf, password, whatsapp, channel },
    }),
  google: (idToken: string, intent: 'login' | 'register' = 'login') =>
    apiFetch<AuthResponse>('/auth/google', {
      method: 'POST',
      auth: false,
      body: { idToken, intent },
    }),
  apple: (
    identityToken: string,
    name?: string | null,
    email?: string | null,
    intent: 'login' | 'register' = 'login',
  ) =>
    apiFetch<AuthResponse>('/auth/apple', {
      method: 'POST',
      auth: false,
      body: { identityToken, name, email, intent },
    }),
  logout: () => apiFetch<void>('/auth/logout', { method: 'POST' }),
  forgotPassword: (usuario: string) =>
    apiFetch<{ email: string | null }>('/auth/forgot-password', {
      method: 'POST',
      auth: false,
      body: { usuario },
    }),
  resetPassword: (token: string, password: string) =>
    apiFetch<void>('/auth/reset-password', {
      method: 'POST',
      auth: false,
      body: { token, password },
    }),
  changePassword: (password: string, currentPassword: string) =>
    apiFetch<void>('/auth/change-password', {
      method: 'POST',
      body: { password, currentPassword },
    }),
  verifyEmail: (token: string) =>
    apiFetch<AuthResponse>('/auth/verify-email', {
      method: 'POST',
      auth: false,
      body: { token },
    }),
}
