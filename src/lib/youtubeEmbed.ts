/** Wait before offering a tap when locked autoplay has not started. Any device. */
export const AUTOPLAY_GESTURE_MS = 2500

/**
 * After playback has started, a pause this long counts as the end.
 * Some Android WebViews (Motorola) report the end of a locked clip as
 * paused (state 2) and never send ended (state 0).
 */
export const PAUSE_AS_ENDED_MS = 2_000

/**
 * No further player message for this long, after playback started, counts as a freeze.
 * Keep in sync with PLAYBACK_STALL_MS in public/youtube-embed.html.
 */
export const PLAYBACK_STALL_MS = 12_000

/** True when playback has not started after the wait. No device check. */
export function needsPlayGesture(started: boolean, elapsedMs: number): boolean {
  return !started && elapsedMs >= AUTOPLAY_GESTURE_MS
}

/** Production HTTPS host for the YouTube iframe proxy (avoids Error 153 on iOS). */
export const YOUTUBE_EMBED_PROXY =
  'https://conora.com.br/app/youtube-embed.html'

export type YoutubeEmbedOptions = {
  useProxy?: boolean
  /** Autoplay with the control bar, keyboard, and fullscreen hidden. */
  locked?: boolean
  /**
   * Locked playback that still shows the YouTube play control.
   * Used after the browser blocks unmuted autoplay, so the tap lands inside the iframe.
   */
  interactive?: boolean
  /** Host origin required by the YouTube IFrame API when locked. */
  origin?: string
}

/** Build an in-app YouTube embed URL (web + Capacitor WebView). */
export function youtubeEmbedSrc(videoId: string, options?: YoutubeEmbedOptions): string {
  const id = videoId.trim()
  const locked = options?.locked === true
  const params = new URLSearchParams({
    playsinline: '1',
    rel: '0',
    modestbranding: '1',
    // Keep playback in the iframe; avoid pushing the YouTube app / Safari.
    fs: locked ? '0' : '1',
  })
  if (locked) {
    params.set('autoplay', '1')
    params.set('controls', options?.interactive ? '1' : '0')
    params.set('disablekb', options?.interactive ? '0' : '1')
    params.set('iv_load_policy', '3')
    params.set('enablejsapi', '1')
  }
  // Any embed we watch (onboarding, help, tutorial, live) needs the player API.
  if (options?.origin) {
    params.set('enablejsapi', '1')
    params.set('origin', options.origin)
  }
  if (options?.useProxy) {
    // Capacitor WKWebView omits Referer; YouTube then returns Error 153.
    // Load our HTTPS page so the nested YouTube iframe gets a valid Referer.
    params.set('v', id)
    if (locked) params.set('locked', '1')
    return `${YOUTUBE_EMBED_PROXY}?${params.toString()}`
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${params.toString()}`
}

/** YouTube IFrame API player state, or null when the message is unrelated. */
export function youtubePlayerState(data: unknown): number | null {
  if (!data || typeof data !== 'object') return null
  const record = data as { event?: unknown; info?: unknown; source?: unknown }
  if (record.source !== undefined && record.source !== 'conora-youtube') return null
  const info = record.info
  if (record.event === 'onStateChange') {
    if (typeof info === 'number') return info
    if (info && typeof info === 'object' && typeof (info as { playerState?: unknown }).playerState === 'number') {
      return (info as { playerState: number }).playerState
    }
  }
  if (
    record.event === 'infoDelivery' &&
    info &&
    typeof info === 'object' &&
    typeof (info as { playerState?: unknown }).playerState === 'number'
  ) {
    return (info as { playerState: number }).playerState
  }
  return null
}

export type PlaybackSignal = 'playing' | 'paused' | 'buffering' | 'ended' | 'error' | 'heartbeat' | 'unrelated'

/** Classify a YouTube (or proxy) postMessage for the locked onboarding player. */
export function playbackSignal(data: unknown): PlaybackSignal {
  if (!data || typeof data !== 'object') return 'unrelated'
  const record = data as { event?: unknown; source?: unknown }
  if (record.source !== undefined && record.source !== 'conora-youtube') return 'unrelated'
  if (record.event === 'onError') return 'error'
  const state = youtubePlayerState(data)
  if (state === 0) return 'ended'
  if (state === 1) return 'playing'
  if (state === 2) return 'paused'
  if (state === 3) return 'buffering'
  if (typeof record.event === 'string') return 'heartbeat'
  return 'unrelated'
}

export type PlaybackWatch = 'end' | 'arm-pause' | 'arm-stall' | 'ignore'

/** YouTube embed error when the player rejects the host (missing referer). */
export const YOUTUBE_EMBED_BLOCKED = 153

/** Player error code, `proxy` when our embed page failed, or null. */
export function youtubeErrorCode(data: unknown): number | 'proxy' | null {
  if (!data || typeof data !== 'object') return null
  const record = data as { event?: unknown; info?: unknown; source?: unknown }
  if (record.source !== undefined && record.source !== 'conora-youtube') return null
  if (record.event !== 'onError') return null
  if (record.info === 'proxy') return 'proxy'
  if (typeof record.info === 'number' && Number.isFinite(record.info)) return record.info
  return null
}

/**
 * Playback watch for every in-app player.
 * A real end or a player error finishes the clip, even if playback never started.
 * Pause and stall only count after playback has started.
 */
export function playbackWatchAction(started: boolean, signal: PlaybackSignal): PlaybackWatch {
  if (signal === 'unrelated') return 'ignore'
  if (signal === 'ended' || signal === 'error') return 'end'
  if (!started) return 'ignore'
  if (signal === 'paused') return 'arm-pause'
  return 'arm-stall'
}

/** Extract a video id from watch / shorts / live / youtu.be / embed URLs, or return the raw id. */
export function youtubeVideoId(input: string): string {
  const raw = input.trim().replace(/[.,;:!?)]+$/g, '')
  if (/^[\w-]{11}$/.test(raw)) return raw
  try {
    const url = new URL(raw)
    if (url.hostname.includes('youtu.be')) {
      const id = (url.pathname.split('/').filter(Boolean)[0] ?? raw).replace(/[.,;:!?)]+$/g, '')
      return /^[\w-]{11}$/.test(id) ? id : raw
    }
    const shorts = url.pathname.match(/\/shorts\/([\w-]{11})/)
    if (shorts?.[1]) return shorts[1]
    const live = url.pathname.match(/\/live\/([\w-]{11})/)
    if (live?.[1]) return live[1]
    const embed = url.pathname.match(/\/embed\/([\w-]{11})/)
    if (embed?.[1]) return embed[1]
    const v = url.searchParams.get('v')
    if (v) {
      const id = v.trim().replace(/[.,;:!?)]+$/g, '')
      if (/^[\w-]{11}$/.test(id)) return id
    }
  } catch {
    /* plain id fallback */
  }
  return raw
}
