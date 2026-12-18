import { useEffect, useId, useRef, useState } from 'react'
import {
  AUTOPLAY_GESTURE_MS,
  PAUSE_AS_ENDED_MS,
  PLAYBACK_STALL_MS,
  YOUTUBE_EMBED_BLOCKED,
  needsPlayGesture,
  playbackSignal,
  playbackWatchAction,
  youtubeEmbedSrc,
  youtubeErrorCode,
  youtubeVideoId,
} from '../lib/youtubeEmbed'
import { trackVideoIssue, type VideoIssue } from '../lib/journeyTrack'
import { isNativeApp } from '../lib/platform'
import styles from './YoutubeEmbed.module.css'

type Props = {
  /** YouTube id or any watch/shorts/youtu.be/embed URL. */
  video: string
  title: string
  /**
   * Frame shape. Shorts / vertical clips use portrait (9:16).
   * Regular YouTube uploads use landscape (16:9).
   */
  aspect?: 'portrait' | 'landscape'
  'data-onboarding-video'?: string
  /** Autoplay, hide native controls, and report when playback reaches the end. */
  locked?: boolean
  onEnded?: () => void
}

function parseMessage(data: unknown): unknown {
  if (typeof data === 'string') {
    try {
      return JSON.parse(data) as unknown
    } catch {
      return null
    }
  }
  return data
}

/**
 * In-app YouTube player (iframe embed). Used on web and inside the Capacitor
 * WebView on Android/iOS so playback stays in Conora instead of opening YouTube.
 */
export function YoutubeEmbed({
  video,
  title,
  aspect = 'portrait',
  'data-onboarding-video': onboardingKey,
  locked = false,
  onEnded,
}: Props) {
  const proxy = isNativeApp()
  const videoId = youtubeVideoId(video)
  const origin = typeof window === 'undefined' ? undefined : window.location.origin
  const [needsGesture, setNeedsGesture] = useState(false)
  const [interactive, setInteractive] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [unresponsive, setUnresponsive] = useState(false)
  const src = youtubeEmbedSrc(videoId, {
    useProxy: proxy,
    locked,
    interactive,
    origin,
  })
  const widgetId = `yt-${useId().replace(/:/g, '')}`
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const started = useRef(false)
  const ended = useRef(false)
  const pauseTimer = useRef<number | null>(null)
  const stallTimer = useRef<number | null>(null)
  const loaded = useRef(false)
  const reported = useRef(new Set<VideoIssue>())
  const onEndedRef = useRef(onEnded)
  onEndedRef.current = onEnded
  const phaseRef = useRef(onboardingKey)
  phaseRef.current = onboardingKey
  const finishRef = useRef<() => void>(() => {})
  const reportRef = useRef<(issue: VideoIssue) => void>(() => {})
  const frameClass = aspect === 'landscape' ? styles.frameLandscape : styles.framePortrait
  const coverPlayer = locked && (!interactive || playing)
  const playRef = useRef<() => void>(() => {})

  function post(message: object) {
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify(message), '*')
  }

  reportRef.current = (issue) => {
    if (reported.current.has(issue)) return
    reported.current.add(issue)
    const screen = typeof window === 'undefined' ? '/' : window.location.pathname || '/'
    trackVideoIssue(screen, issue, phaseRef.current)
  }

  playRef.current = () => {
    if (proxy) {
      post({ source: 'conora-youtube-cmd', func: 'playVideo', args: [] })
      return
    }
    post({
      event: 'command',
      func: 'playVideo',
      args: [],
      id: widgetId,
      channel: 'widget',
    })
  }

  useEffect(() => {
    if (!locked) return
    const timer = window.setTimeout(() => {
      if (!needsPlayGesture(started.current, AUTOPLAY_GESTURE_MS) || ended.current) return
      setNeedsGesture(true)
      reportRef.current(proxy && !loaded.current ? 'proxy' : 'noplay')
      finishRef.current()
    }, AUTOPLAY_GESTURE_MS)
    return () => window.clearTimeout(timer)
  }, [locked, src, proxy])

  useEffect(() => {
    function clearWatch() {
      if (pauseTimer.current !== null) window.clearTimeout(pauseTimer.current)
      if (stallTimer.current !== null) window.clearTimeout(stallTimer.current)
      pauseTimer.current = null
      stallTimer.current = null
    }

    function finish() {
      if (ended.current) return
      ended.current = true
      clearWatch()
      onEndedRef.current?.()
    }

    finishRef.current = finish

    function note(issue?: VideoIssue) {
      if (issue) reportRef.current(issue)
      if (locked || onEndedRef.current) finish()
      else setUnresponsive(true)
    }

    function armPause() {
      clearWatch()
      pauseTimer.current = window.setTimeout(() => note(), PAUSE_AS_ENDED_MS)
    }

    function armStall() {
      clearWatch()
      stallTimer.current = window.setTimeout(() => note('stall'), PLAYBACK_STALL_MS)
    }

    function onMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow || ended.current) return
      const data = parseMessage(event.data)
      const signal = playbackSignal(data)
      if (signal === 'playing') {
        started.current = true
        setNeedsGesture(false)
        setPlaying(true)
        setUnresponsive(false)
      }
      if (signal === 'error') {
        const code = youtubeErrorCode(data)
        const issue = code === YOUTUBE_EMBED_BLOCKED ? 'yt153' : code === 'proxy' ? 'proxy' : undefined
        note(issue)
        return
      }
      const action = playbackWatchAction(started.current, signal)
      if (action === 'end') finish()
      else if (action === 'arm-pause') armPause()
      else if (action === 'arm-stall') armStall()
    }

    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('message', onMessage)
      clearWatch()
    }
  }, [locked])

  useEffect(() => {
    if (!locked || !import.meta.env.DEV || !onboardingKey) return
    function onSkip(event: Event) {
      const detail = (event as CustomEvent<string>).detail
      if (detail !== onboardingKey || ended.current) return
      finishRef.current()
    }
    window.addEventListener('conora:onboarding-video-ended', onSkip)
    return () => window.removeEventListener('conora:onboarding-video-ended', onSkip)
  }, [locked, onboardingKey])

  function onFrameLoad() {
    loaded.current = true
    if (!proxy) {
      post({ event: 'listening', id: widgetId, channel: 'widget' })
    }
    if (locked) playRef.current()
  }

  function onFrameError() {
    if (!proxy || ended.current) return
    reportRef.current('proxy')
    finishRef.current()
    if (!locked && !onEndedRef.current) setUnresponsive(true)
  }

  function startFromGesture() {
    // Autoplay did not start. The shield blocks the iframe, so the tap must
    // reach YouTube's own play control. Same path on every device.
    setInteractive(true)
    setNeedsGesture(false)
  }

  return (
    <div>
      <div className={[frameClass, locked ? styles.locked : ''].filter(Boolean).join(' ')}>
        <iframe
          ref={iframeRef}
          id={widgetId}
          className={[styles.player, coverPlayer ? styles.playerLocked : ''].filter(Boolean).join(' ')}
          src={src}
          title={title}
          allow={
            locked
              ? 'autoplay; encrypted-media'
              : 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
          }
          allowFullScreen={!locked}
          referrerPolicy="strict-origin-when-cross-origin"
          loading={locked ? 'eager' : 'lazy'}
          tabIndex={locked ? -1 : undefined}
          data-onboarding-video={onboardingKey}
          onLoad={onFrameLoad}
          onError={onFrameError}
        />
        {coverPlayer ? <div className={styles.shield} aria-hidden="true" /> : null}
        {locked && needsGesture && !interactive ? (
          <button type="button" className={styles.start} onClick={startFromGesture}>
            Tocar
          </button>
        ) : null}
        {locked && interactive && !playing ? (
          <p className={styles.tapHint}>Toque no play para começar.</p>
        ) : null}
      </div>
      {unresponsive ? (
        <p className={styles.problem}>O vídeo não respondeu. Toque no play para tentar de novo.</p>
      ) : null}
    </div>
  )
}
