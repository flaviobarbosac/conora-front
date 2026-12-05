import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  afterConversation,
  canCompanionListen,
  getListenMode,
  isCompanionMuted,
  parseCompanionControl,
  setCompanionMuted,
  setListenMode,
} from './companionPrefs'

const memory = new Map<string, string>()

describe('companion prefs', () => {
  beforeEach(() => {
    memory.clear()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => memory.set(k, v),
      removeItem: (k: string) => memory.delete(k),
      clear: () => memory.clear(),
      key: () => null,
      length: 0,
    })
    vi.stubGlobal('window', { dispatchEvent: () => true })
  })

  it('defaults to tap-to-talk and speaking', () => {
    expect(getListenMode()).toBe('tap')
    expect(isCompanionMuted()).toBe(false)
  })

  it('stores the mode and mute per device', () => {
    setListenMode('wake')
    setCompanionMuted(true)
    expect(getListenMode()).toBe('wake')
    expect(isCompanionMuted()).toBe(true)
    setListenMode('off')
    setCompanionMuted(false)
    expect(getListenMode()).toBe('off')
    expect(isCompanionMuted()).toBe(false)
  })

  it('ignores an unknown stored mode', () => {
    localStorage.setItem('conora.companionListen', 'always')
    expect(getListenMode()).toBe('tap')
  })

  it('listens only with the account switch on and the device not off', () => {
    expect(canCompanionListen(true, 'tap')).toBe(true)
    expect(canCompanionListen(true, 'wake')).toBe(true)
    expect(canCompanionListen(true, 'off')).toBe(false)
    expect(canCompanionListen(false, 'wake')).toBe(false)
  })

  it('releases the mic after a conversation unless the mode is wake', () => {
    expect(afterConversation('tap')).toBe('close')
    expect(afterConversation('off')).toBe('close')
    expect(afterConversation('wake')).toBe('wake')
  })
})

describe('parseCompanionControl', () => {
  it.each([
    ['pare de ouvir', 'stop-listening'],
    ['para de escutar', 'stop-listening'],
    ['chega de ouvir', 'stop-listening'],
    ['desliga o microfone', 'stop-listening'],
    ['silêncio', 'mute'],
    ['modo mudo', 'mute'],
    ['fica quieto', 'mute'],
    ['responda por escrito', 'mute'],
    ['tira o mudo', 'unmute'],
    ['desligar o modo mudo', 'unmute'],
    ['sai do modo mudo', 'unmute'],
    ['volte a falar', 'unmute'],
  ])('reads "%s" as %s', (phrase, control) => {
    expect(parseCompanionControl(phrase)).toBe(control)
  })

  it.each([
    'lança 50 reais de mercado',
    'abre o orçamento',
    'pode falar',
    'quanto gastei com silêncio absoluto ltda',
    'lança 30 reais de fone para ouvir música',
  ])(
    'leaves "%s" to the normal flow',
    (phrase) => {
      expect(parseCompanionControl(phrase)).toBeNull()
    },
  )
})
