/** Build an in-app YouTube embed URL (web + Capacitor WebView). */
export function youtubeEmbedSrc(videoId: string): string {
  const id = videoId.trim()
  const params = new URLSearchParams({
    playsinline: '1',
    rel: '0',
    modestbranding: '1',
    // Keep playback in the iframe; avoid pushing the YouTube app / Safari.
    fs: '1',
  })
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
