import { describe, expect, it } from 'vitest'
import { matchesPersonName, timelineLine } from './abandonmentTimeline'

describe('timelineLine', () => {
  it('joins the screen with the journey action and keeps a business action on its own', () => {
    expect(timelineLine({ kind: 'Navigate', path: '/orcamento' })).toBe('Navegou · Orçamento')
    expect(timelineLine({ kind: 'Navigate', path: '/lancamentos' })).toBe('Navegou · Lançamentos')
    expect(timelineLine({ kind: 'Login', path: '/' })).toBe('Entrou · Início')
    expect(timelineLine({ kind: 'EntryCreated', path: null })).toBe('Lançamento')
    expect(timelineLine({ kind: 'Video:stall:instructions', path: '/onboarding' })).toBe('Vídeo travou · Onboarding')
  })
})

describe('matchesPersonName', () => {
  it('keeps every person when the query is empty and matches the name ignoring case and accents', () => {
    expect(matchesPersonName('João Souza', '')).toBe(true)
    expect(matchesPersonName('João Souza', '   ')).toBe(true)
    expect(matchesPersonName('João Souza', 'joao')).toBe(true)
    expect(matchesPersonName('João Souza', 'SOUZA')).toBe(true)
    expect(matchesPersonName('Ana  Lima', 'ana lima')).toBe(true)
  })

  it('rejects another name and does not use the event text', () => {
    expect(matchesPersonName('João Souza', 'maria')).toBe(false)
    expect(matchesPersonName('João Souza', 'orçamento')).toBe(false)
    expect(matchesPersonName('', 'joao')).toBe(false)
  })
})