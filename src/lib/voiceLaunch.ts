/**
 * Product gate for the Ian/Clara voice feature.
 * The feature ships to everyone, but the mic only exists when the user turns on
 * "Voz no Conora" (`voiceEnabled` on the profile, off by default).
 */
export const VOICE_FEATURE_AVAILABLE = true

/** Mic visible and voice listen allowed only when the preference is explicitly on. */
export function isVoiceMicActive(voiceEnabled: boolean | undefined | null): boolean {
  return VOICE_FEATURE_AVAILABLE && voiceEnabled === true
}

function foldWord(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
}

const GREETINGS = new Set(['oi', 'ola', 'ei', 'hey', 'opa', 'fala'])

/**
 * Wake word check. The companion name ("ian" / "clara") must be a whole word in the
 * first two tokens (index 0, or index 1 only after a greeting). Mid-phrase names are ignored
 * so ambient speech does not wake the mic.
 * Returns null when the wake rule fails; otherwise the phrase without the name
 * (and without a greeting right before it).
 */
export function stripWakeName(phrase: string, companion: string): string | null {
  const name = foldWord(companion)
  const words = phrase.trim().split(/\s+/).filter(Boolean)
  if (!name || words.length === 0) {
    return null
  }
  const nameIndex = words.findIndex((word) => foldWord(word) === name)
  if (nameIndex < 0) {
    return null
  }
  if (nameIndex > 1) {
    return null
  }
  if (nameIndex === 1 && !GREETINGS.has(foldWord(words[0]))) {
    return null
  }
  const kept: string[] = []
  for (let i = 0; i < words.length; i += 1) {
    if (i === nameIndex) {
      continue
    }
    if (i === nameIndex - 1 && GREETINGS.has(foldWord(words[i]))) {
      continue
    }
    kept.push(words[i])
  }
  return kept.join(' ').trim()
}
