import { registerPlugin } from '@capacitor/core'
import { familyApi } from '../api/finance'
import { isNativeApp } from './platform'

type ConoraMetaSdkPlugin = {
  getInstallReferrer(): Promise<{ referrer: string }>
}

const ConoraMetaSdk = registerPlugin<ConoraMetaSdkPlugin>('ConoraMetaSdk')

const STORAGE_KEY = 'conora.acquisition.done'

function alreadySent(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function markSent(): void {
  try {
    localStorage.setItem(STORAGE_KEY, '1')
  } catch {
    // ignore
  }
}

/** Web: UTM query on first open, stored until login. */
const PENDING_UTM_KEY = 'conora.acquisition.pending'

export function stashWebAcquisitionFromUrl(href?: string): void {
  const source =
    href ??
    (typeof window !== 'undefined' ? window.location.href : '')
  if (!source) return
  try {
    const url = new URL(source)
    const parts: string[] = []
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid']) {
      const value = url.searchParams.get(key)
      if (value) parts.push(`${key}=${value}`)
    }
    if (parts.length === 0) return
    if (!localStorage.getItem(PENDING_UTM_KEY)) {
      localStorage.setItem(PENDING_UTM_KEY, parts.join('&'))
    }
  } catch {
    // ignore
  }
}

async function readReferrer(): Promise<string> {
  if (isNativeApp()) {
    try {
      const result = await ConoraMetaSdk.getInstallReferrer()
      if (result?.referrer?.trim()) return result.referrer.trim()
    } catch {
      // plugin missing or Play Referrer unavailable
    }
  }
  try {
    const pending = localStorage.getItem(PENDING_UTM_KEY)
    if (pending?.trim()) return pending.trim()
  } catch {
    // ignore
  }
  return ''
}

/**
 * Once per device after login: send Play Install Referrer (Android) or stashed web UTMs.
 * Server stores the first value only.
 */
export async function captureAcquisitionOnce(): Promise<void> {
  if (alreadySent()) return
  try {
    const profile = await familyApi.profile()
    if (profile.acquisitionChannel) {
      markSent()
      return
    }
    const referrer = await readReferrer()
    await familyApi.captureAcquisition(referrer || null)
    markSent()
    try {
      localStorage.removeItem(PENDING_UTM_KEY)
    } catch {
      // ignore
    }
  } catch {
    // retry on next session
  }
}
