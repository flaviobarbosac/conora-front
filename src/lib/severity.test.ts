import { describe, expect, it } from 'vitest'
import { groupAlertsBySeverity, toneFromSeverity } from './severity'

describe('toneFromSeverity', () => {
  it('maps known severities', () => {
    expect(toneFromSeverity('Ok')).toBe('ok')
    expect(toneFromSeverity('Attention')).toBe('warning')
    expect(toneFromSeverity('Limit')).toBe('warning')
    expect(toneFromSeverity('Exceeded')).toBe('danger')
    expect(toneFromSeverity('Info')).toBe('info')
    expect(toneFromSeverity('anything')).toBe('info')
  })

  it('groups the bell as overrun, limit, attention, then neutral', () => {
    const grouped = groupAlertsBySeverity([
      { severity: 'Attention', code: 'a' },
      { severity: 'Info', code: 'i' },
      { severity: 'Exceeded', code: 'e' },
      { severity: 'Limit', code: 'l' },
      { severity: 'Attention', code: 'b' },
    ])
    expect(grouped.map((group) => group.severity)).toEqual(['Exceeded', 'Limit', 'Attention', 'Info'])
    expect(grouped.find((group) => group.severity === 'Attention')?.items.map((item) => item.code)).toEqual(['a', 'b'])
  })
})
