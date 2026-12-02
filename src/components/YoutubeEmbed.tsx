import { youtubeEmbedSrc, youtubeVideoId } from '../lib/youtubeEmbed'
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
}: Props) {
  const src = youtubeEmbedSrc(youtubeVideoId(video), { useProxy: isNativeApp() })
  const frameClass = aspect === 'landscape' ? styles.frameLandscape : styles.framePortrait

  return (
    <div className={frameClass}>
      <iframe
        className={styles.player}
        src={src}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        loading="lazy"
        data-onboarding-video={onboardingKey}
      />
    </div>
  )
}
