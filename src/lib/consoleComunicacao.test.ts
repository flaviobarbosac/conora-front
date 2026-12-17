import { describe, expect, it } from 'vitest'
import {
  parseComunicacaoChannel,
  parseComunicacaoUserIds,
  parseWhatsAppGuide,
  SENDABLE_EMAIL_KEYS,
} from './consoleComunicacao'

describe('consoleComunicacao', () => {
  it('reads the channel and guide from the query', () => {
    expect(parseComunicacaoChannel('push')).toBe('push')
    expect(parseComunicacaoChannel('whatsapp')).toBe('whatsapp')
    expect(parseComunicacaoChannel('live')).toBe('live')
    expect(parseComunicacaoChannel(null)).toBe('email')
    expect(parseWhatsAppGuide('manual')).toBe('manual')
    expect(parseWhatsAppGuide(null)).toBe('live')
  })

  it('keeps selected user ids from the query', () => {
    expect(parseComunicacaoUserIds('a,b , c')).toEqual(['a', 'b', 'c'])
    expect(parseComunicacaoUserIds(null)).toEqual([])
  })

  it('allows only safe e-mail keys for send', () => {
    expect(SENDABLE_EMAIL_KEYS.has('boas-vindas')).toBe(true)
    expect(SENDABLE_EMAIL_KEYS.has('personalizado')).toBe(true)
    expect(SENDABLE_EMAIL_KEYS.has('validar-email')).toBe(false)
  })
})
