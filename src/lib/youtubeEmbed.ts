/** Production HTTPS host for the YouTube iframe proxy (avoids Error 153 on iOS). */
export const YOUTUBE_EMBED_PROXY =
  'https://conora.com.br/app/youtube-embed.html'

/** Build an in-app YouTube embed URL (web + Capacitor WebView). */
export function youtubeEmbedSrc(
  videoId: string,
  options?: { useProxy?: boolean },
): string {
  const id = videoId.trim()
  const params = new URLSearchParams({
    playsinline: '1',
    rel: '0',
    modestbranding: '1',
    // Keep playback in the iframe; avoid pushing the YouTube app / Safari.
    fs: '1',
  })
  if (options?.useProxy) {
    // Capacitor WKWebView omits Referer; YouTube then returns Error 153.
    // Load our HTTPS page so the nested YouTube iframe gets a valid Referer.
    params.set('v', id)
    return `${YOUTUBE_EMBED_PROXY}?${params.toString()}`
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${params.toString()}`
}

/** Extract a video id from watch / shorts / youtu.be / embed URLs, or return the raw id. */
export function youtubeVideoId(input: string): string {
  const raw = input.trim()
  if (/^[\w-]{11}$/.test(raw)) return raw
  try {
    const url = new URL(raw)
    if (url.hostname.includes('youtu.be')) {
      return url.pathname.split('/').filter(Boolean)[0] ?? raw
    }
    const shorts = url.pathname.match(/\/shorts\/([\w-]{11})/)
    if (shorts?.[1]) return shorts[1]
    const embed = url.pathname.match(/\/embed\/([\w-]{11})/)
    if (embed?.[1]) return embed[1]
    const v = url.searchParams.get('v')
    if (v && /^[\w-]{11}$/.test(v)) return v
  } catch {
    /* plain id fallback */
  }
  return raw
}
