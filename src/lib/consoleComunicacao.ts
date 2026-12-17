export type ComunicacaoChannel = 'email' | 'whatsapp' | 'push' | 'live'
export type WhatsAppGuide = 'live' | 'manual'

export function parseComunicacaoChannel(value: string | null): ComunicacaoChannel {
  if (value === 'whatsapp' || value === 'push' || value === 'email' || value === 'live') return value
  return 'email'
}

export function parseWhatsAppGuide(value: string | null): WhatsAppGuide {
  return value === 'manual' ? 'manual' : 'live'
}

export function parseComunicacaoUserIds(value: string | null): string[] {
  if (!value) return []
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

export const SENDABLE_EMAIL_KEYS = new Set([
  'boas-vindas',
  'degustacao',
  'orcamento-dia-1',
  'orcamento-dia-3',
  'uso-1',
  'uso-2',
  'uso-3',
  'uso-4',
  'uso-5',
  'uso-6',
  'hotmart',
  'personalizado',
])
