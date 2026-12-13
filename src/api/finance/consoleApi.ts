import { apiFetch } from '../client'
import { json } from './helpers'
import type {
  ConsoleEmailSendInput,
  ConsoleGeoConfig,
  ConsoleGeoCoordenada,
  ConsoleGeoMap,
  ConsoleKpis,
  ConsolePushSendInput,
  ConsoleSendResult,
  ConsoleUserAccess,
  ConsoleWhatsAppManualInput,
  JourneyAbandonmentRow,
  LiveBroadcastJob,
  PlanKind,
  ScheduleLiveBroadcastInput,
  WhatsAppWindowResponse,
} from './types'
export type ConsoleEmailKind = {
  key: string
  label: string
  subject: string
}

export type ConsoleEmailPreview = {
  subject: string
  html: string
}

export const consoleApi = {
  kpis: () => apiFetch<ConsoleKpis>('/console/kpis'),
  geo: () => apiFetch<ConsoleGeoMap>('/console/geo'),
  geoConfig: () => apiFetch<ConsoleGeoConfig>('/console/geo/config'),
  saveGeoConfig: (body: Pick<ConsoleGeoConfig, 'pinLabelCampo' | 'pinLabelTexto' | 'mostrarRotulo' | 'camposVisiveis'>) =>
    apiFetch<ConsoleGeoConfig>('/console/geo/config', json('PUT', body)),
  geoCoordenadas: (itens: ConsoleGeoCoordenada[]) =>
    apiFetch<{ alterados: number }>('/console/geo/coordenadas', json('POST', itens)),
  abandonment: () => apiFetch<JourneyAbandonmentRow[]>('/console/abandonment'),
  emails: () => apiFetch<ConsoleEmailKind[]>('/console/emails'),
  emailPreview: (key: string) => apiFetch<ConsoleEmailPreview>(`/console/emails/${encodeURIComponent(key)}/preview`),
  emailCustomPreview: (subject: string, message: string, name?: string) =>
    apiFetch<ConsoleEmailPreview>(
      '/console/emails/personalizado/preview',
      json('POST', { subject, message, name }),
    ),
  sendEmail: (body: ConsoleEmailSendInput) =>
    apiFetch<ConsoleSendResult>('/console/emails/send', json('POST', body)),
  listUsers: () => apiFetch<ConsoleUserAccess[]>('/console/users/registered'),
  scheduleLive: (body: ScheduleLiveBroadcastInput) =>
    apiFetch<LiveBroadcastJob>('/console/whatsapp/live/schedule', json('POST', body)),
  listLiveJobs: () => apiFetch<LiveBroadcastJob[]>('/console/whatsapp/live/jobs'),
  cancelLiveJob: (id: string) =>
    apiFetch<LiveBroadcastJob>(`/console/whatsapp/live/jobs/${id}/cancel`, json('POST', {})),
  whatsappWindow: (usuarioId: string) =>
    apiFetch<WhatsAppWindowResponse>(`/console/whatsapp/janela?usuarioId=${encodeURIComponent(usuarioId)}`),
  sendWhatsAppManual: (body: ConsoleWhatsAppManualInput) =>
    apiFetch<ConsoleSendResult>('/console/whatsapp/manual', json('POST', body)),
  sendPush: (body: ConsolePushSendInput) =>
    apiFetch<ConsoleSendResult>('/console/push/send', json('POST', body)),
  setGrant: (id: string, indefinite: boolean, until: string | null) =>
    apiFetch<ConsoleUserAccess>(`/console/users/${id}/grant`, json('POST', { indefinite, until })),
  assignPlan: (id: string, plan: PlanKind) =>
    apiFetch<ConsoleUserAccess>(`/console/users/${id}/plan`, json('POST', { plan })),
}
