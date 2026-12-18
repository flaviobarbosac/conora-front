import { describe, expect, it } from 'vitest'
import { timelineLine } from './abandonmentTimeline'

describe('timelineLine', () => {
  it('joins the screen with the journey action and keeps a business action on its own', () => {
    expect(timelineLine({ kind: 'Navigate', path: '/orcamento' })).toBe('Navegou · Orçamento')
    expect(timelineLine({ kind: 'Navigate', path: '/lancamentos' })).toBe('Navegou · Lançamentos')
    expect(timelineLine({ kind: 'Login', path: '/' })).toBe('Entrou · Início')
    expect(timelineLine({ kind: 'EntryCreated', path: null })).toBe('Lançamento')
    expect(timelineLine({ kind: 'Video:stall:instructions', path: '/onboarding' })).toBe('Vídeo travou · Onboarding')
  })
})