import { describe, expect, it } from 'vitest'
import { VOICE_FEATURE_AVAILABLE, isVoiceMicActive, stripWakeName } from './voiceLaunch'

describe('voiceLaunch', () => {
  it('keeps the feature available', () => {
    expect(VOICE_FEATURE_AVAILABLE).toBe(true)
  })

  it('activates the mic only when voiceEnabled is exactly true', () => {
    expect(isVoiceMicActive(true)).toBe(true)
    expect(isVoiceMicActive(false)).toBe(false)
    expect(isVoiceMicActive(null)).toBe(false)
    expect(isVoiceMicActive(undefined)).toBe(false)
  })

  it('requires the companion name early as wake word and strips it', () => {
    expect(stripWakeName('quanto gastei hoje', 'ian')).toBeNull()
    expect(stripWakeName('Ian, quanto gastei hoje', 'ian')).toBe('quanto gastei hoje')
    expect(stripWakeName('oi Clara abre o orçamento', 'clara')).toBe('abre o orçamento')
    expect(stripWakeName('Clara', 'clara')).toBe('')
    expect(stripWakeName('Ian, quanto gastei', 'clara')).toBeNull()
  })

  it('accepts the name only as a whole word at the start of the phrase', () => {
    expect(stripWakeName('gastei vinte no ian mercado', 'ian')).toBeNull()
    expect(stripWakeName('quanto gastei, Ian', 'ian')).toBeNull()
    expect(stripWakeName('oi gastei com ian', 'ian')).toBeNull()
    expect(stripWakeName('bom dia Ian abre o raio-x', 'ian')).toBeNull()
    expect(stripWakeName('iana abre o raio-x', 'ian')).toBeNull()
    expect(stripWakeName('ola Ian, quanto gastei', 'ian')).toBe('quanto gastei')
    expect(stripWakeName('Hey clara fecha o mês', 'clara')).toBe('fecha o mês')
  })

  it('ignores the companion name mid-phrase (false wake)', () => {
    expect(stripWakeName('gastei vinte no ian mercado', 'ian')).toBeNull()
    expect(stripWakeName('paguei a clara ontem', 'clara')).toBeNull()
    expect(stripWakeName('hoje ian quanto gastei', 'ian')).toBeNull()
  })
})
