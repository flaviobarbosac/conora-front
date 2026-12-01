export type Tone = 'ok' | 'info' | 'warning' | 'danger'

/** Bell order: overrun, then the ceiling, then the 70% warning, then neutral notices. */
const SEVERITY_RANK = ['Exceeded', 'Limit', 'Attention', 'Info', 'Ok'] as const

/**
 * Maps API severity to the existing badge palette.
 * Exceeded is red, Limit and Attention are yellow, Info (and unknown) is the neutral blue.
 */
export function toneFromSeverity(severity: string): Tone {
  switch (severity) {
    case 'Ok':
      return 'ok'
    case 'Attention':
    case 'Limit':
      return 'warning'
    case 'Exceeded':
      return 'danger'
    default:
      return 'info'
  }
}

export function groupAlertsBySeverity<T extends { severity: string }>(items: T[]): { severity: string; items: T[] }[] {
  const buckets = new Map<string, T[]>()
  for (const item of items) {
    const list = buckets.get(item.severity)
    if (list) {
      list.push(item)
    } else {
      buckets.set(item.severity, [item])
    }
  }
  const known = SEVERITY_RANK.filter((severity) => buckets.has(severity))
  const rest = [...buckets.keys()].filter((severity) => !known.includes(severity as (typeof SEVERITY_RANK)[number]))
  return [...known, ...rest].map((severity) => ({ severity, items: buckets.get(severity) ?? [] }))
}
