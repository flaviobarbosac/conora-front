import { apiFetch } from '../client'
import { json } from './helpers'
import type {
  ConsoleGeoConfig,
  ConsoleGeoCoordenada,
  ConsoleGeoMap,
  ConsoleKpis,
  ConsoleUserAccess,
  JourneyAbandonmentRow,
  LiveBroadcastInput,
  LiveBroadcastResult,
  PlanKind,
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
  listUsers: () => apiFetch<ConsoleUserAccess[]>('/console/users/registered'),
  sendLive: (body: LiveBroadcastInput) =>
    apiFetch<LiveBroadcastResult>('/console/whatsapp/live', json('POST', body)),
  setGrant: (id: string, indefinite: boolean, until: string | null) =>
    apiFetch<ConsoleUserAccess>(`/console/users/${id}/grant`, json('POST', { indefinite, until })),
  assignPlan: (id: string, plan: PlanKind) =>
    apiFetch<ConsoleUserAccess>(`/console/users/${id}/plan`, json('POST', { plan })),
}
