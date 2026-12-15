import { describe, expect, it } from 'vitest'
import { liveWesternPalette } from './liveWesternTheme'

describe('liveWesternPalette', () => {
  it('picks debt palette for juros / bola de neve', () => {
    expect(liveWesternPalette('A bola de neve dos juros').id).toBe('debt')
  })

  it('picks budget palette for orçamento', () => {
    expect(liveWesternPalette('Orçamento 2027').id).toBe('budget')
  })

  it('falls back to classic western', () => {
    expect(liveWesternPalette('Live especial').id).toBe('classic')
  })
})
