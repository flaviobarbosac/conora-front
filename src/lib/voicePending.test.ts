import { beforeEach, describe, expect, it, vi } from 'vitest'
import { VOICE_PENDING_KEY, loadPendingVoiceAction, savePendingVoiceAction } from './voicePending'

describe('voicePending', () => {
  const store = new Map<string, string>()

  beforeEach(() => {
    store.clear()
    vi.stubGlobal('window', {
      sessionStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
        removeItem: (key: string) => void store.delete(key),
      },
    })
  })

  it('round-trips each pending action', () => {
    savePendingVoiceAction({ kind: 'close-month', ym: '2026-11' })
    expect(loadPendingVoiceAction()).toEqual({ kind: 'close-month', ym: '2026-11' })
    savePendingVoiceAction({ kind: 'invite-family', email: 'a@b.com' })
    expect(loadPendingVoiceAction()).toEqual({ kind: 'invite-family', email: 'a@b.com' })
    savePendingVoiceAction({ kind: 'invite-email' })
    expect(loadPendingVoiceAction()).toEqual({ kind: 'invite-email' })
  })

  it('clears on null and ignores garbage', () => {
    savePendingVoiceAction({ kind: 'invite-email' })
    savePendingVoiceAction(null)
    expect(loadPendingVoiceAction()).toBeNull()
    store.set(VOICE_PENDING_KEY, '{"kind":"nope"}')
    expect(loadPendingVoiceAction()).toBeNull()
    store.set(VOICE_PENDING_KEY, 'not json')
    expect(loadPendingVoiceAction()).toBeNull()
  })
})
