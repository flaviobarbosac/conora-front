import { describe, expect, it } from 'vitest'
import {
  ONBOARDING_STEP_LABELS,
  ONBOARDING_WALKTHROUGH,
  canCompleteOnboarding,
  needsWelcomeVideoCatchUp,
  resumeOnboardingStep,
} from './onboardingFlow'

const endereco = {
  logradouro: 'Rua A',
  numero: 'S/N',
  bairro: 'Centro',
  municipio: 'Vitória',
  uf: 'ES',
}

describe('onboarding walkthrough (ponta a ponta)', () => {
  it('covers boas-vindas, dados, diagnóstico e instruções na ordem', () => {
    expect(ONBOARDING_WALKTHROUGH.map((s) => s.step)).toEqual([
      'video',
      'profile',
      'diagnosis',
      'instructions',
    ])
    expect(ONBOARDING_WALKTHROUGH.flatMap((s) => s.collects)).toEqual([
      'vídeo de boas-vindas',
      'telefone',
      'CEP',
      'logradouro',
      'número',
      'bairro',
      'município',
      'UF',
      'renda fixa',
      'parcela de dívida',
      'patrimônio',
      'projeto de vida',
      'instruções iniciais',
    ])
  })

  it('exposes the wizard labels in order', () => {
    expect(Object.values(ONBOARDING_STEP_LABELS)).toEqual([
      'Vídeo boas-vindas',
      'Seus dados',
      'Diagnóstico',
      'Instruções iniciais',
      'Avisos no celular',
    ])
    expect(ONBOARDING_STEP_LABELS.instructions).not.toBe(ONBOARDING_STEP_LABELS.video)
  })

  it('resumes mid-flow through the four steps', () => {
    expect(
      resumeOnboardingStep({ phone: '27999999999', cep: '29000000', ...endereco, welcomeVideoSeen: false }),
    ).toBe('video')

    expect(
      resumeOnboardingStep({
        phone: null,
        cep: null,
        welcomeVideoSeen: true,
        hasDiagnostico: false,
      }),
    ).toBe('profile')

    expect(
      resumeOnboardingStep({
        phone: '27999999999',
        cep: '29000000',
        ...endereco,
        welcomeVideoSeen: true,
        hasDiagnostico: false,
      }),
    ).toBe('diagnosis')

    expect(
      resumeOnboardingStep({
        phone: '27999999999',
        cep: '29000000',
        ...endereco,
        welcomeVideoSeen: true,
        hasDiagnostico: true,
      }),
    ).toBe('instructions')
  })

  it('only completes when all four gates are satisfied', () => {
    expect(
      canCompleteOnboarding({
        phone: '27999999999',
        cep: '29000-000',
        ...endereco,
        welcomeVideoSeen: true,
        hasDiagnostico: true,
        instructionsSeen: false,
      }).ok,
    ).toBe(false)

    expect(
      canCompleteOnboarding({
        phone: '27999999999',
        cep: '29000-000',
        ...endereco,
        welcomeVideoSeen: true,
        hasDiagnostico: true,
        instructionsSeen: true,
      }).ok,
    ).toBe(true)
  })

  it('simulates the full happy path step by step', () => {
    let state = {
      phone: '',
      cep: '',
      logradouro: '',
      numero: '',
      bairro: '',
      municipio: '',
      uf: '',
      welcomeVideoSeen: false as boolean,
      hasDiagnostico: false,
      instructionsSeen: false,
    }
    expect(resumeOnboardingStep(state)).toBe('video')

    state = { ...state, welcomeVideoSeen: true }
    expect(resumeOnboardingStep(state)).toBe('profile')

    state = { ...state, phone: '27988887777', cep: '29100000', ...endereco, municipio: 'Serra' }
    expect(resumeOnboardingStep(state)).toBe('diagnosis')

    state = { ...state, hasDiagnostico: true }
    expect(resumeOnboardingStep(state)).toBe('instructions')
    expect(canCompleteOnboarding(state).ok).toBe(false)

    state = { ...state, instructionsSeen: true }
    expect(canCompleteOnboarding(state).ok).toBe(true)
  })

  it('shows the welcome video once when onboarding was already finished', () => {
    expect(needsWelcomeVideoCatchUp({ onboardingCompleted: true, welcomeVideoSeen: false })).toBe(true)
    expect(needsWelcomeVideoCatchUp({ onboardingCompleted: true, welcomeVideoSeen: true })).toBe(false)
    expect(needsWelcomeVideoCatchUp({ onboardingCompleted: false, welcomeVideoSeen: false })).toBe(false)
  })
})
