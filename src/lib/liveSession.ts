import type { LiveSessionStatus } from '../api/finance'

export function liveSessionStatusLabel(status: LiveSessionStatus): string {
  switch (status) {
    case 'Scheduled':
      return 'Agendada'
    case 'InProgress':
      return 'Em andamento'
    case 'Ended':
      return 'Encerrada'
    case 'Cancelled':
      return 'Cancelada'
    default:
      return status
  }
}

export function maskLiveName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0]
  const last = parts[parts.length - 1]
  const initial = last.charAt(0).toUpperCase()
  return `${parts[0]} ${initial}.`
}

/**
 * Public headline lines: keep the last word alone on the second line
 * (e.g. "orçamento sem mistério" → ["orçamento sem", "mistério"]).
 */
export function splitLiveHeadlineLines(title: string): [string] | [string, string] {
  const parts = title.trim().split(/\s+/).filter(Boolean)
  if (parts.length <= 1) return [title.trim()]
  const last = parts[parts.length - 1]
  const first = parts.slice(0, -1).join(' ')
  return [first, last]
}

/** Public subheadline: middle dots as separators; keep a single visual line when possible. */
export function formatLiveSubheadlineLine(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ')
  if (!clean) return ''
  if (clean.includes('•')) {
    return clean
      .split('•')
      .map((part) => part.trim())
      .filter(Boolean)
      .join(' • ')
  }
  if (clean.includes(',')) {
    return clean
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .join(' • ')
  }
  const known = clean.match(
    /^(Uma live prática)\s+(pra quem quer sair do vermelho)\s+(sem abrir mão do presente)$/i,
  )
  if (known) return `${known[1]} • ${known[2]} • ${known[3]}`
  return clean
}

/** Title → URL slug: lowercase, no accents, spaces to hyphens. */
export function slugFromLiveTitle(title: string): string {
  const raw = title
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  const slug = raw
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
  return slug.length >= 2 ? slug : ''
}

/** App path for the public live page (basename /app/ already applied by the router). */
export function livePublicAppPath(slug: string): string {
  return `/live/${encodeURIComponent(slug)}`
}

/** Absolute URL for window.open in the current environment. */
export function livePublicAbsoluteUrl(slug: string): string {
  const clean = slug.trim()
  if (!clean) return ''
  const base = (import.meta.env.BASE_URL || '/app/').replace(/\/?$/, '/')
  return `${window.location.origin}${base}live/${encodeURIComponent(clean)}`
}

export type LiveFaqFormItem = { question: string; answer: string }

export type LiveTestimonialFormItem = { name: string; text: string; photoUrl: string }

export function emptyLiveFaqSlots(count = 3): LiveFaqFormItem[] {
  return Array.from({ length: count }, () => ({ question: '', answer: '' }))
}

/** Normalize API FAQ into exactly three editable slots for the console form. */
export function padLiveFaqSlots(items: LiveFaqFormItem[] | null | undefined, count = 3): LiveFaqFormItem[] {
  const slots = emptyLiveFaqSlots(count)
  ;(items ?? []).slice(0, count).forEach((item, index) => {
    slots[index] = {
      question: (item.question ?? '').trim(),
      answer: (item.answer ?? '').trim(),
    }
  })
  return slots
}

export function emptyLiveTestimonialSlots(count = 3): LiveTestimonialFormItem[] {
  return Array.from({ length: count }, () => ({ name: '', text: '', photoUrl: '' }))
}

export function padLiveTestimonialSlots(
  items: Array<{ name?: string | null; text?: string | null; photoUrl?: string | null }> | null | undefined,
  count = 3,
): LiveTestimonialFormItem[] {
  const slots = emptyLiveTestimonialSlots(count)
  ;(items ?? []).slice(0, count).forEach((item, index) => {
    slots[index] = {
      name: (item.name ?? '').trim(),
      text: (item.text ?? '').trim(),
      photoUrl: (item.photoUrl ?? '').trim(),
    }
  })
  return slots
}

export function defaultLiveForm() {
  return {
    code: '',
    theme: '',
    headline: '',
    subheadline: '',
    urgency: '',
    guarantee: '',
    eventDate: '2026-12-17',
    eventTime: '18:30',
    script: 'Bola de neve\nVirada\nPromessa\nFamília\nOferta',
    promoPath: '',
    externalUrl: '',
    youtubeUrl: '',
    faq: emptyLiveFaqSlots(),
    testimonials: emptyLiveTestimonialSlots(),
  }
}

const WEEKDAYS_PT = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
] as const

/** Parse YYYY-MM-DD as a local calendar day (no UTC shift). */
function parseLiveDate(eventDate: string): Date | null {
  const match = eventDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date
}

function formatLiveClock(eventTime: string): string {
  const match = eventTime.trim().match(/^(\d{1,2}):(\d{2})/)
  if (!match) return ''
  const hour = Number(match[1])
  const minute = match[2]
  return minute === '00' ? `às ${hour}h` : `às ${hour}h${minute}`
}

/**
 * Commercial pt-BR line for the public live page.
 * Ex.: "Na próxima quinta-feira, dia 17, às 18h30, não perca"
 */
export function livePublicWhenLine(eventDate: string, eventTime: string, now = new Date()): string {
  const date = parseLiveDate(eventDate)
  if (!date) {
    const clock = formatLiveClock(eventTime)
    return clock ? `${eventDate.trim()} ${clock}, não perca` : `${eventDate.trim()}, não perca`
  }

  const weekday = WEEKDAYS_PT[date.getDay()]
  const day = date.getDate()
  const clock = formatLiveClock(eventTime)

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const eventDay = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.round((eventDay.getTime() - today.getTime()) / 86_400_000)

  let lead: string
  if (diffDays === 0) lead = `Hoje, ${weekday}, dia ${day}`
  else if (diffDays === 1) lead = `Amanhã, ${weekday}, dia ${day}`
  else if (diffDays > 1 && diffDays <= 7) lead = `Na próxima ${weekday}, dia ${day}`
  else lead = `Na ${weekday}, dia ${day}`

  return clock ? `${lead}, ${clock}, não perca` : `${lead}, não perca`
}
