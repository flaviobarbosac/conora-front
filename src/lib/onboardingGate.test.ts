/** @deprecated Prefer onboardingFlow.test.ts — kept as alias suite. */
import { describe, expect, it } from 'vitest'
import { canCompleteOnboarding } from './onboardingFlow'

const endereco = {
  logradouro: 'Rua A',
  numero: 'S/N',
  bairro: 'Centro',
  municipio: 'Vitória',
  uf: 'ES',
}

describe('onboarding completion gate', () => {
  it('blocks when video, phone, cep, diagnóstico or instructions is missing', () => {
    expect(
      canCompleteOnboarding({ phone: null, cep: null, welcomeVideoSeen: false, hasCard: false }).missing,
    ).toEqual(['video', 'phone', 'cep', 'diagnostico', 'instructions'])
  })

  it('allows when all gates are present without a card or account', () => {
    expect(
      canCompleteOnboarding({
        phone: '27999999999',
        cep: '29000-000',
        ...endereco,
        welcomeVideoSeen: true,
        hasCard: false,
        hasDiagnostico: true,
        instructionsSeen: true,
      }).ok,
    ).toBe(true)
  })

  it('keeps the user able to retry after leaving instructions incomplete', () => {
    const afterSkip = canCompleteOnboarding({
      phone: '27999999999',
      cep: '29000000',
      ...endereco,
      welcomeVideoSeen: true,
      hasDiagnostico: true,
      instructionsSeen: false,
    })
    expect(afterSkip.ok).toBe(false)
    expect(afterSkip.missing).toContain('instructions')
    expect(afterSkip.missing).not.toContain('phone')
  })
})
