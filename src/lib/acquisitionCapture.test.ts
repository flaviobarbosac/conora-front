import { beforeEach, describe, expect, it, vi } from 'vitest'

const memory = new Map<string, string>()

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

vi.mock('../api/finance', () => ({
  familyApi: {
    profile: vi.fn(),
    captureAcquisition: vi.fn(),
  },
}))

vi.mock('./platform', () => ({
  isNativeApp: () => false,
}))

import { familyApi } from '../api/finance'
import { captureAcquisitionOnce, stashWebAcquisitionFromUrl } from './acquisitionCapture'

describe('acquisitionCapture', () => {
  beforeEach(() => {
    memory.clear()
    vi.mocked(familyApi.profile).mockReset()
    vi.mocked(familyApi.captureAcquisition).mockReset()
  })

  it('stashes UTM from the URL', () => {
    stashWebAcquisitionFromUrl('https://conora.com.br/app/?utm_source=facebook&utm_campaign=ep2&x=1')
    expect(memory.get('conora.acquisition.pending') ?? '').toContain('utm_source=facebook')
  })

  it('posts referrer once when profile has no channel', async () => {
    memory.set('conora.acquisition.pending', 'utm_source=youtube')
    vi.mocked(familyApi.profile).mockResolvedValue({ acquisitionChannel: null } as never)
    vi.mocked(familyApi.captureAcquisition).mockResolvedValue({ acquisitionChannel: 'youtube' } as never)

    await captureAcquisitionOnce()
    await captureAcquisitionOnce()

    expect(familyApi.captureAcquisition).toHaveBeenCalledTimes(1)
    expect(familyApi.captureAcquisition).toHaveBeenCalledWith('utm_source=youtube')
  })

  it('skips when server already has a channel', async () => {
    vi.mocked(familyApi.profile).mockResolvedValue({ acquisitionChannel: 'meta' } as never)
    await captureAcquisitionOnce()
    expect(familyApi.captureAcquisition).not.toHaveBeenCalled()
  })
})
