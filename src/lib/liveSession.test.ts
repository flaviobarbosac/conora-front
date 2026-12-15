import { describe, expect, it } from 'vitest'
import {
  formatLiveSubheadlineLine,
  livePublicWhenLine,
  liveSessionStatusLabel,
  maskLiveName,
  slugFromLiveTitle,
  splitLiveHeadlineLines,
} from './liveSession'

describe('liveSession', () => {
  it('labels live status', () => {
    expect(liveSessionStatusLabel('Scheduled')).toBe('Agendada')
    expect(liveSessionStatusLabel('Cancelled')).toBe('Cancelada')
  })

  it('masks names for social proof', () => {
    expect(maskLiveName('João Silva')).toBe('João S.')
    expect(maskLiveName('Maria')).toBe('Maria')
    expect(maskLiveName('')).toBe('')
  })

  it('builds slug from title', () => {
    expect(slugFromLiveTitle('Bola de Neve')).toBe('bola-de-neve')
    expect(slugFromLiveTitle('Orçamento 2027')).toBe('orcamento-2027')
    expect(slugFromLiveTitle('')).toBe('')
  })

  it('splits public headline with last word on the second line', () => {
    expect(splitLiveHeadlineLines('orçamento sem mistério')).toEqual(['orçamento sem', 'mistério'])
    expect(splitLiveHeadlineLines('Live')).toEqual(['Live'])
  })

  it('formats subheadline with middle-dot separators', () => {
    expect(
      formatLiveSubheadlineLine(
        'Uma live prática pra quem quer sair do vermelho sem abrir mão do presente',
      ),
    ).toBe('Uma live prática • pra quem quer sair do vermelho • sem abrir mão do presente')
    expect(formatLiveSubheadlineLine('A, B, C')).toBe('A • B • C')
  })

  it('formats the public when line in commercial pt-BR', () => {
    const monday = new Date(2026, 11, 14) // 14/12/2026 = segunda
    expect(livePublicWhenLine('2026-12-17', '18:30', monday)).toBe(
      'Na próxima quinta-feira, dia 17, às 18h30, não perca',
    )
    expect(livePublicWhenLine('2026-12-14', '19:00', monday)).toBe(
      'Hoje, segunda-feira, dia 14, às 19h, não perca',
    )
    expect(livePublicWhenLine('2026-12-15', '18:00', monday)).toBe(
      'Amanhã, terça-feira, dia 15, às 18h, não perca',
    )
  })
})
