import { afterEach, describe, expect, it, vi } from 'vitest'
import { dismissLandscapeHint, isLandscapeHintDismissed } from './landscapeHint'

describe('landscape hint', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps Raio-X and Orcamento dismissals apart', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
    })

    expect(isLandscapeHintDismissed('raio-x')).toBe(false)
    expect(isLandscapeHintDismissed('orcamento')).toBe(false)

    dismissLandscapeHint('raio-x')

    expect(isLandscapeHintDismissed('raio-x')).toBe(true)
    expect(isLandscapeHintDismissed('orcamento')).toBe(false)

    dismissLandscapeHint('orcamento')

    expect(isLandscapeHintDismissed('raio-x')).toBe(true)
    expect(isLandscapeHintDismissed('orcamento')).toBe(true)
  })
})
