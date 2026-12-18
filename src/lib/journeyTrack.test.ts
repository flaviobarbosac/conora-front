import { describe, expect, it, vi } from 'vitest'

vi.mock('../api/finance', () => ({
  journeyApi: { track: vi.fn(() => Promise.resolve()) },
}))

import { videoIssueTrack } from './journeyTrack'

describe('videoIssueTrack', () => {
  it('keeps the screen as the route and puts the onboarding phase in the action', () => {
    expect(videoIssueTrack('/onboarding?welcome=1', 'stall', 'instructions')).toEqual({
      path: '/onboarding',
      kind: 'Video:stall:instructions',
    })
    expect(videoIssueTrack('/ajuda/video/dividas', 'yt153')).toEqual({
      path: '/ajuda/video/dividas',
      kind: 'Video:yt153',
    })
    expect(videoIssueTrack('', 'proxy', 'welcome')).toEqual({
      path: '/',
      kind: 'Video:proxy:welcome',
    })
    expect(videoIssueTrack('/live/aula', 'noplay')).toEqual({
      path: '/live/aula',
      kind: 'Video:noplay',
    })
  })
})
