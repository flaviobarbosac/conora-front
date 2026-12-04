import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { peekPendingShare, setPendingShare, takePendingShare } from './pendingShare'

const photo = { fileName: 'recibo.jpg', mimeType: 'image/jpeg', dataUrl: 'data:image/jpeg;base64,AAAA' }

/** Browser session storage, as far as this module uses it. `refuse` makes it reject writes like a full quota. */
function fakeStorage() {
  const items = new Map<string, string>()
  return {
    refuse: false,
    getItem: (key: string) => items.get(key) ?? null,
    setItem(key: string, value: string) {
      if (this.refuse) throw new DOMException('quota', 'QuotaExceededError')
      items.set(key, value)
    },
    removeItem: (key: string) => void items.delete(key),
  }
}

describe('pending receipt photo', () => {
  let storage: ReturnType<typeof fakeStorage>

  beforeEach(() => {
    storage = fakeStorage()
    vi.stubGlobal('sessionStorage', storage)
  })

  afterEach(() => {
    takePendingShare()
    vi.unstubAllGlobals()
  })

  it('is kept for the next screen and handed over once', () => {
    setPendingShare(photo)

    expect(peekPendingShare()).toEqual(photo)
    expect(takePendingShare()).toEqual(photo)
    expect(peekPendingShare()).toBeNull()
  })

  it('survives a browser storage that refuses a large photo', () => {
    storage.refuse = true

    expect(() => setPendingShare(photo)).not.toThrow()
    expect(peekPendingShare()).toEqual(photo)
    expect(takePendingShare()).toEqual(photo)
    expect(peekPendingShare()).toBeNull()
  })

  it('a new photo replaces one that was held in memory', () => {
    storage.refuse = true
    setPendingShare(photo)
    storage.refuse = false

    const next = { ...photo, fileName: 'outro.jpg' }
    setPendingShare(next)

    expect(peekPendingShare()).toEqual(next)
  })
})
