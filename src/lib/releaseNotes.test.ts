import { describe, expect, it } from 'vitest'
import { latestRelease, RELEASE_NOTES } from './releaseNotes'

describe('release notes', () => {
  it('starts with 26.134 and keeps the shared-month note and 26.100', () => {
    const current = latestRelease()
    expect(RELEASE_NOTES[0]).toBe(current)
    expect(current.version).toBe('26.134')
    expect(current.date).toBe('18/12/2026')
    expect(current.items.join(' ')).toContain('Família anual')
    expect(current.items.join(' ')).toContain('Duo')
    expect(current.items.join(' ').toLowerCase()).not.toContain('console')
    const note133 = RELEASE_NOTES.find((release) => release.version === '26.133')
    expect(note133?.date).toBe('18/12/2026')
    expect(note133?.items).toEqual(['otimização de layout', 'melhorias no processo de onboard'])
    const note132 = RELEASE_NOTES.find((release) => release.version === '26.132')
    expect(note132?.date).toBe('17/12/2026')
    expect(note132?.items.join(' ')).toContain('Tocar')
    expect(note132?.items.join(' ')).toContain('Sicoob')
    expect(note132?.items.join(' ')).toContain('menu do perfil')
    expect(note132?.items.join(' ')).toContain('Onboarding')
    const note131 = RELEASE_NOTES.find((release) => release.version === '26.131')
    expect(note131?.date).toBe('14/12/2026')
    expect(note131?.items.join(' ')).toContain('caixa de e-mail')
    expect(note131?.items.join(' ')).toContain('WhatsApp')
    expect(note131?.items.join(' ')).toContain('depois')
    const note130 = RELEASE_NOTES.find((release) => release.version === '26.130')
    expect(note130?.items.join(' ')).toContain('Recuperar conta')
    expect(note130?.items.join(' ')).toContain('Recuperar senha')
    expect(note130?.items.join(' ')).toContain('7 dias')
    expect(current.items.join(' ').toLowerCase()).not.toContain('console')
    expect(RELEASE_NOTES.find((release) => release.version === '26.128')?.items.join(' ')).toContain(
      'primeiro acesso',
    )
    expect(RELEASE_NOTES.find((release) => release.version === '26.128')?.items.join(' ')).toContain(
      'passa te informar',
    )
    expect(RELEASE_NOTES.find((release) => release.version === '26.128')?.items.join(' ')).toContain(
      'Ativar avisos neste aparelho',
    )
    expect(RELEASE_NOTES.find((release) => release.version === '26.127')?.items.join(' ')).toContain(
      'primeiro acesso',
    )
    expect(RELEASE_NOTES.find((release) => release.version === '26.126')?.items.join(' ')).toContain(
      'Registro Mensal',
    )
    expect(RELEASE_NOTES.find((release) => release.version === '26.126')?.items.join(' ')).toContain('Raio-X')
    const feedbackRelease = RELEASE_NOTES.find((release) => release.version === '26.125')
    expect(feedbackRelease?.items.join(' ')).toContain('feedback')
    expect(RELEASE_NOTES.find((release) => release.version === '26.124')?.items.join(' ')).toContain(
      'faixa de gastos',
    )
    expect(RELEASE_NOTES.find((release) => release.version === '26.123')?.items.join(' ')).toContain('Ian')
    expect(RELEASE_NOTES.find((release) => release.version === '26.123')?.items.join(' ')).toContain('Plano')
    expect(RELEASE_NOTES.find((release) => release.version === '26.122')?.items.join(' ')).toContain(
      'Central de ajuda',
    )
    expect(RELEASE_NOTES.find((release) => release.version === '26.121')?.items.join(' ')).toContain('comprovante')
    expect(RELEASE_NOTES.find((release) => release.version === '26.120')?.items.join(' ')).toContain('recibos')
    expect(RELEASE_NOTES.find((release) => release.version === '26.119')?.items.join(' ')).toContain('primeiro acesso')
    expect(current.items.join(' ').toLowerCase()).not.toContain('console')
    expect(current.items.join(' ').toLowerCase()).not.toContain('testflight')
    expect(RELEASE_NOTES.find((release) => release.version === '26.118')?.items.join(' ')).toContain(
      'boas-vindas',
    )
    expect(RELEASE_NOTES.find((release) => release.version === '26.117')?.items.join(' ')).toContain(
      'extensão de compartilhar',
    )
    expect(RELEASE_NOTES.find((release) => release.version === '26.116')).toBeUndefined()
    expect(RELEASE_NOTES.find((release) => release.version === '26.115')).toBeUndefined()
    expect(RELEASE_NOTES.find((release) => release.version === '26.112')).toBeUndefined()
    expect(RELEASE_NOTES.find((release) => release.version === '26.111')).toBeUndefined()
    expect(RELEASE_NOTES.every((release) => release.items.length > 0)).toBe(true)
    expect(RELEASE_NOTES.find((release) => release.version === '26.114')?.items.join(' ')).toContain('Visão geral')
    expect(RELEASE_NOTES.find((release) => release.version === '26.113')?.date).toBe('30/11/2026')
    const published = RELEASE_NOTES.find((release) => release.version === '26.110')
    expect(published?.date).toBe('30/11/2026')
    const note = published?.items.join(' ') ?? ''
    expect(note).toContain('Projetos de vida')
    expect(note).toContain('patrimônio')
    expect(note).toContain('saldo inicial')
    expect(note).toContain('Membros')
    expect(note.toLowerCase()).not.toContain('console')
    const layout = RELEASE_NOTES.find((release) => release.version === '26.108')
    expect(layout?.date).toBe('18/11/2026')
    expect(layout?.items.join(' ')).toContain('Aprimoração de layout')
    const previousReserve = RELEASE_NOTES.find((release) => release.version === '26.107')
    expect(previousReserve?.items.join(' ')).toContain('Raio-X')
    expect(previousReserve?.items.join(' ')).toContain('Reserva de emergência')
    expect(previousReserve?.items.join(' ')).toContain('Lançamentos')
    const previousVideo = RELEASE_NOTES.find((release) => release.version === '26.106')
    expect(previousVideo?.items.join(' ')).toContain('Vídeo rápido')
    expect(previousVideo?.items.join(' ')).toContain('Onboarding')
    const cadastros = RELEASE_NOTES.find((release) => release.version === '26.105')
    expect(cadastros?.items.join(' ')).toContain('Cadastros')
    const shared = RELEASE_NOTES.find((release) => release.version === '26.103')
    expect(shared?.date).toBe('17/11/2026')
    expect(shared?.items.join(' ')).toContain('acompanhamento da análise financeira do consultor')
    const previous = RELEASE_NOTES.find((release) => release.version === '26.100')
    expect(previous?.date).toBe('16/11/2026')
    const text = (previous?.items ?? []).join(' ')
    expect(text).toContain('consultor')
    expect(text).toContain('CNPJ')
    expect(text).toContain('código vale uma vez')
    expect(text).toContain('7 dias')
    expect(text).toContain('29,90')
    expect(text).toContain('499')
    expect(text).toContain('menu do perfil')
  })
})
