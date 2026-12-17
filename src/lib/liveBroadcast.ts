import type { LiveBroadcastTemplate } from '../api/finance'

export type LiveTemplate = {
  id: LiveBroadcastTemplate
  label: string
  needsDate: boolean
  needsTime: boolean
}

/** Calendar value (yyyy-mm-dd) → the day written in the WhatsApp message. */
export function liveDateForMessage(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return value.trim()
  return `${match[3]}/${match[2]}/${match[1]}`
}

/** Time value (HH:mm) → the hour written in the WhatsApp message, e.g. 19h or 19h30. */
export function liveTimeForMessage(value: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim())
  if (!match) return value.trim()
  const hour = String(Number(match[1]))
  return match[2] === '00' ? `${hour}h` : `${hour}h${match[2]}`
}

export function formatScheduledLocal(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!match) return value
  return `${match[3]}/${match[2]}/${match[1]} às ${match[4]}:${match[5]}`
}

export function defaultScheduleLocal(from = new Date()): string {
  const next = new Date(from.getTime() + 60 * 60 * 1000)
  next.setMinutes(0, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(next.getHours())}:${pad(next.getMinutes())}`
}

export function liveJobStatusLabel(status: string): string {
  switch (status) {
    case 'Scheduled':
      return 'Na fila'
    case 'Sending':
      return 'Enviando'
    case 'Sent':
      return 'Enviado'
    case 'Failed':
      return 'Falhou'
    case 'Cancelled':
      return 'Cancelado'
    default:
      return status
  }
}

export const LIVE_TEMPLATES: ReadonlyArray<LiveTemplate> = [
  { id: 'convite', label: 'Convite — quem ainda não se inscreveu', needsDate: true, needsTime: true },
  { id: 'confirmacao', label: 'Confirmação da inscrição', needsDate: true, needsTime: true },
  { id: 'lembrete', label: 'Lembrete no dia da live', needsDate: false, needsTime: true },
  { id: 'agora', label: 'A live começou agora', needsDate: false, needsTime: false },
]

export type BroadcastAccessGroup = 'trial' | 'subscribed' | 'granted' | 'expired' | 'lapsed' | 'blocked'

export const BROADCAST_ACCESS_GROUPS: ReadonlyArray<{ id: BroadcastAccessGroup; label: string }> = [
  { id: 'trial', label: 'Em degustação' },
  { id: 'subscribed', label: 'Pagante' },
  { id: 'granted', label: 'Concessão do console' },
  { id: 'expired', label: 'Plano vencido' },
  { id: 'lapsed', label: 'Degustação vencida' },
  { id: 'blocked', label: 'Degustação encerrada' },
]
