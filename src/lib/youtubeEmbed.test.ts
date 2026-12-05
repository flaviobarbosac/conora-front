import { describe, expect, it } from 'vitest'
import { YOUTUBE_EMBED_PROXY, youtubeEmbedSrc, youtubeVideoId } from './youtubeEmbed'

describe('youtubeEmbed', () => {
  it('keeps a plain id', () => {
    expect(youtubeVideoId('YBFYryVE7GA')).toBe('YBFYryVE7GA')
  })

  it('parses shorts and youtu.be links', () => {
    expect(youtubeVideoId('https://www.youtube.com/shorts/aDJJoaIIz-M')).toBe('aDJJoaIIz-M')
    expect(youtubeVideoId('https://youtu.be/bCv4RUEXBs4')).toBe('bCv4RUEXBs4')
  })

  it('builds an in-app nocookie embed with playsinline', () => {
    const src = youtubeEmbedSrc('YBFYryVE7GA')
    expect(src).toContain('youtube-nocookie.com/embed/YBFYryVE7GA')
    expect(src).toContain('playsinline=1')
  })

  it('uses the HTTPS proxy on native to avoid YouTube Error 153', () => {
    const src = youtubeEmbedSrc('YBFYryVE7GA', { useProxy: true })
    expect(src.startsWith(`${YOUTUBE_EMBED_PROXY}?`)).toBe(true)
    expect(src).toContain('v=YBFYryVE7GA')
    expect(src).toContain('playsinline=1')
    expect(src).not.toContain('youtube-nocookie.com')
  })
})
