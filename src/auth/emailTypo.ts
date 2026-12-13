// Suggests a fix for common typos in the domain of an e-mail address ("gmial.com" -> "gmail.com").
// Signups with a mistyped domain hard-bounce the validation e-mail and hurt the SES reputation.

const KNOWN_DOMAINS = [
  'gmail.com',
  'hotmail.com',
  'outlook.com',
  'outlook.com.br',
  'live.com',
  'yahoo.com',
  'yahoo.com.br',
  'icloud.com',
  'uol.com.br',
  'bol.com.br',
  'terra.com.br',
] as const

const KNOWN_TLDS = ['com', 'com.br', 'net', 'org', 'br'] as const

function distance(a: string, b: string): number {
  // Damerau-Levenshtein (optimal string alignment): a swap of adjacent letters counts as one edit.
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
      }
    }
  }
  return d[a.length][b.length]
}

function closest(value: string, candidates: readonly string[], maxDistance: number): string | null {
  let best: string | null = null
  let bestDistance = maxDistance + 1
  for (const candidate of candidates) {
    const current = distance(value, candidate)
    if (current < bestDistance) {
      best = candidate
      bestDistance = current
    }
  }
  return best
}

/** Returns the corrected address, or null when the domain looks right or is unknown. */
export function suggestEmailFix(raw: string): string | null {
  const email = raw.trim().toLowerCase()
  const at = email.lastIndexOf('@')
  if (at < 1 || at === email.length - 1) return null

  const local = email.slice(0, at)
  const domain = email.slice(at + 1)
  if ((KNOWN_DOMAINS as readonly string[]).includes(domain)) return null

  const knownDomain = closest(domain, KNOWN_DOMAINS, 2)
  if (knownDomain) return `${local}@${knownDomain}`

  // Unknown provider: only fix an obviously broken ending ("empresa.con" -> "empresa.com").
  const dot = domain.indexOf('.')
  if (dot < 1) return null
  const name = domain.slice(0, dot)
  const tld = domain.slice(dot + 1)
  if ((KNOWN_TLDS as readonly string[]).includes(tld)) return null
  const knownTld = closest(tld, KNOWN_TLDS, 1)
  return knownTld ? `${local}@${name}.${knownTld}` : null
}
