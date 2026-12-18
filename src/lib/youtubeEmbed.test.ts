import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  AUTOPLAY_GESTURE_MS,
  PAUSE_AS_ENDED_MS,
  PLAYBACK_STALL_MS,
  YOUTUBE_EMBED_PROXY,
  needsPlayGesture,
  playbackSignal,
  playbackWatchAction,
  youtubeEmbedSrc,
  youtubeErrorCode,
  youtubePlayerState,
  youtubeVideoId,
} from './youtubeEmbed'

describe('youtubeEmbed', () => {
  it('keeps a plain id', () => {
    expect(youtubeVideoId('YBFYryVE7GA')).toBe('YBFYryVE7GA')
  })

  it('parses shorts, live and youtu.be links', () => {
    expect(youtubeVideoId('https://www.youtube.com/shorts/aDJJoaIIz-M')).toBe('aDJJoaIIz-M')
    expect(youtubeVideoId('https://www.youtube.com/live/YBFYryVE7GA')).toBe('YBFYryVE7GA')
    expect(youtubeVideoId('https://www.youtube.com/live/Qp35jk-AvyQ.')).toBe('Qp35jk-AvyQ')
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

  it('locks onboarding playback: autoplay, no controls, no keyboard, no fullscreen', () => {
    const src = youtubeEmbedSrc('YBFYryVE7GA', { locked: true, origin: 'http://localhost:5175' })
    expect(src).toContain('autoplay=1')
    expect(src).toContain('controls=0')
    expect(src).toContain('disablekb=1')
    expect(src).toContain('fs=0')
    expect(src).toContain('enablejsapi=1')
    expect(src).toContain('origin=http%3A%2F%2Flocalhost%3A5175')
  })

  it('shows Tocar on any device when autoplay has not started in 2.5s', () => {
    expect(AUTOPLAY_GESTURE_MS).toBe(2500)
    expect(needsPlayGesture(false, 2499)).toBe(false)
    expect(needsPlayGesture(false, 2500)).toBe(true)
    expect(needsPlayGesture(true, 5000)).toBe(false)
  })

  it('shows the YouTube play control when autoplay needs a tap inside the player', () => {
    const src = youtubeEmbedSrc('YBFYryVE7GA', { locked: true, interactive: true })
    expect(src).toContain('autoplay=1')
    expect(src).toContain('controls=1')
    expect(src).toContain('enablejsapi=1')
  })

  it('forwards the lock to the native proxy', () => {
    const src = youtubeEmbedSrc('aDJJoaIIz-M', { useProxy: true, locked: true })
    expect(src.startsWith(`${YOUTUBE_EMBED_PROXY}?`)).toBe(true)
    expect(src).toContain('v=aDJJoaIIz-M')
    expect(src).toContain('locked=1')
    expect(src).toContain('autoplay=1')
    expect(src).toContain('controls=0')
  })

  it('reads the ended state from a YouTube message', () => {
    expect(youtubePlayerState({ event: 'onStateChange', info: 0 })).toBe(0)
    expect(youtubePlayerState({ event: 'onStateChange', info: { playerState: 1 } })).toBe(1)
    expect(youtubePlayerState({ event: 'infoDelivery', info: { playerState: 2 } })).toBe(2)
    expect(youtubePlayerState({ event: 'onReady' })).toBeNull()
    expect(youtubePlayerState({ source: 'other', event: 'onStateChange', info: 0 })).toBeNull()
    expect(youtubePlayerState({ source: 'conora-youtube', event: 'onStateChange', info: 0 })).toBe(0)
  })

  it('ends a locked clip on real end, on error after start, or when messages stop', () => {
    expect(PAUSE_AS_ENDED_MS).toBe(2000)
    expect(PLAYBACK_STALL_MS).toBeGreaterThan(PAUSE_AS_ENDED_MS)
    expect(playbackSignal({ event: 'onStateChange', info: 0 })).toBe('ended')
    expect(playbackSignal({ event: 'onStateChange', info: 2 })).toBe('paused')
    expect(playbackSignal({ event: 'onStateChange', info: 1 })).toBe('playing')
    expect(playbackSignal({ event: 'infoDelivery', info: { currentTime: 4 } })).toBe('heartbeat')
    expect(playbackSignal({ event: 'onError', info: 150 })).toBe('error')
    expect(playbackSignal({ source: 'conora-youtube', event: 'onError' })).toBe('error')
    expect(playbackSignal({ source: 'other', event: 'onError' })).toBe('unrelated')

    expect(playbackWatchAction(false, 'ended')).toBe('end')
    expect(playbackWatchAction(true, 'ended')).toBe('end')
    expect(playbackWatchAction(true, 'error')).toBe('end')
    expect(playbackWatchAction(false, 'error')).toBe('end')
    expect(youtubeErrorCode({ event: 'onError', info: 153 })).toBe(153)
    expect(youtubeErrorCode({ source: 'conora-youtube', event: 'onError', info: 'proxy' })).toBe('proxy')
    expect(youtubeErrorCode({ source: 'other', event: 'onError', info: 153 })).toBeNull()
    expect(playbackWatchAction(true, 'paused')).toBe('arm-pause')
    expect(playbackWatchAction(false, 'paused')).toBe('ignore')
    expect(playbackWatchAction(true, 'playing')).toBe('arm-stall')
    expect(playbackWatchAction(true, 'buffering')).toBe('arm-stall')
    expect(playbackWatchAction(true, 'heartbeat')).toBe('arm-stall')
    expect(playbackWatchAction(false, 'heartbeat')).toBe('ignore')
    expect(playbackWatchAction(true, 'unrelated')).toBe('ignore')
  })

  it('turns the player API on for help and live embeds when the origin is known', () => {
    const src = youtubeEmbedSrc('YBFYryVE7GA', { origin: 'https://conora.com.br' })
    expect(src).toContain('enablejsapi=1')
    expect(src).toContain('origin=https%3A%2F%2Fconora.com.br')
    expect(src).not.toContain('controls=0')
  })

  it('keeps the native proxy from replaying a pause and forwards player errors', () => {
    const html = readFileSync(fileURLToPath(new URL('../../public/youtube-embed.html', import.meta.url)), 'utf8')
    expect(html).toContain("event: 'onError', info: 'proxy'")
    expect(html).toContain("event: 'onError', info: data.info")
    expect(html).not.toContain('state === 2) command')
  })
})
