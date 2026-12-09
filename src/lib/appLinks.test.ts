import { describe, expect, it } from 'vitest'
import { appLinkRoute, consumeAppLinkRoute } from './appLinks'

describe('appLinkRoute', () => {
  it('maps custom-scheme e-mail links to in-app routes', () => {
    expect(appLinkRoute('conora://validar-email?token=ABC123')).toBe('/validar-email?token=ABC123')
    expect(appLinkRoute('conora://redefinir-senha?token=XYZ')).toBe('/redefinir-senha?token=XYZ')
  })

  it('maps the app home link to the dashboard', () => {
    expect(appLinkRoute('https://conora.com.br/app')).toBe('/')
    expect(appLinkRoute('https://conora.com.br/app/')).toBe('/')
    expect(appLinkRoute('https://www.conora.com.br/app/')).toBe('/')
  })

  it('maps HTTPS App/Universal Links to in-app routes', () => {
    expect(appLinkRoute('https://conora.com.br/app/validar-email?token=ABC')).toBe(
      '/validar-email?token=ABC',
    )
    expect(appLinkRoute('https://www.conora.com.br/app/redefinir-senha?token=XYZ')).toBe(
      '/redefinir-senha?token=XYZ',
    )
  })

  it('maps a console feedback link to that item', () => {
    const id = '11111111-2222-3333-4444-555555555555'
    expect(appLinkRoute(`https://conora.com.br/app/console/feedback/${id}`)).toBe(
      `/console/feedback/${id}`,
    )
    expect(appLinkRoute(`conora://app/console/feedback/${id}`)).toBe(`/console/feedback/${id}`)
  })

  it('ignores other hosts, pages and links without token', () => {
    expect(appLinkRoute('https://example.com/app/validar-email?token=ABC')).toBeNull()
    expect(appLinkRoute('https://conora.com.br/app/login')).toBeNull()
    expect(appLinkRoute('https://conora.com.br/app/orçamento?token=ABC')).toBeNull()
    expect(appLinkRoute('conora://compartilhar')).toBeNull()
    expect(appLinkRoute('conora://validar-email')).toBeNull()
    expect(appLinkRoute('not a url')).toBeNull()
  })

  it('records consumed routes without throwing', () => {
    expect(() => consumeAppLinkRoute('/validar-email?token=ABC')).not.toThrow()
  })
})
