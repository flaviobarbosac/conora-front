/**
 * Pending voice confirm (close month / invite) kept in sessionStorage so a mic failure
 * or a re-render does not lose the question the user was answering.
 */
export type PendingVoiceAction =
  | { kind: 'close-month'; ym: string }
  | { kind: 'invite-family'; email: string }
  | { kind: 'invite-email' }

export const VOICE_PENDING_KEY = 'conora.voicePendingAction'

function isPending(value: unknown): value is PendingVoiceAction {
  if (!value || typeof value !== 'object') {
    return false
  }
  const item = value as Record<string, unknown>
  if (item.kind === 'close-month') {
    return typeof item.ym === 'string' && item.ym.length > 0
  }
  if (item.kind === 'invite-family') {
    return typeof item.email === 'string' && item.email.length > 0
  }
  return item.kind === 'invite-email'
}

export function loadPendingVoiceAction(): PendingVoiceAction | null {
  try {
    const raw = window.sessionStorage.getItem(VOICE_PENDING_KEY)
    if (!raw) {
      return null
    }
    const parsed: unknown = JSON.parse(raw)
    return isPending(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function savePendingVoiceAction(action: PendingVoiceAction | null): void {
  try {
    if (action) {
      window.sessionStorage.setItem(VOICE_PENDING_KEY, JSON.stringify(action))
    } else {
      window.sessionStorage.removeItem(VOICE_PENDING_KEY)
    }
  } catch {
    // Storage unavailable: the in-memory ref still holds the action.
  }
}
