import { addressReady } from './cep'

/** Pure onboard resume / completion rules used by OnboardingPage and tests. */

export type OnboardingResumeInput = {
  phone: string | null | undefined
  cep: string | null | undefined
  logradouro?: string | null
  numero?: string | null
  bairro?: string | null
  municipio?: string | null
  uf?: string | null
  /** Welcome clip acknowledged (step 1). */
  welcomeVideoSeen?: boolean | null
  /** Diagnostic yes/no answers saved for the Raio-X journey. */
  hasDiagnostico?: boolean
  /** Step 4 (instruções iniciais) acknowledged. Local until onboard completes. */
  instructionsSeen?: boolean | null
  /** @deprecated Prefer instructionsSeen. */
  panoramaSeen?: boolean | null
  /** @deprecated Bank account is no longer part of onboard. Ignored when present. */
  hasAccount?: boolean
  /** Card is optional on the free-tier onboard; kept for callers that still pass it. */
  hasCard?: boolean
}

export type OnboardingStep = 'video' | 'profile' | 'diagnosis' | 'instructions' | 'notifications'

/** Exact wizard labels — keep in sync with OnboardingPage stepper. */
export const ONBOARDING_STEP_LABELS: Record<OnboardingStep, string> = {
  video: 'Vídeo boas-vindas',
  profile: 'Seus dados',
  diagnosis: 'Diagnóstico',
  instructions: 'Instruções iniciais',
  notifications: 'Avisos no celular',
}

/** Finished onboarding before the welcome clip was recorded as seen. One catch-up, not a new onboard. */
export function needsWelcomeVideoCatchUp(input: {
  onboardingCompleted: boolean
  welcomeVideoSeen?: boolean | null
}): boolean {
  return input.onboardingCompleted && input.welcomeVideoSeen === false
}

function instructionsDone(input: OnboardingResumeInput): boolean {
  return !!(input.instructionsSeen ?? input.panoramaSeen)
}

export function resumeOnboardingStep(input: OnboardingResumeInput): OnboardingStep {
  if (!input.welcomeVideoSeen) return 'video'
  const phoneOk = digitsOnly(input.phone).length >= 10
  if (!phoneOk || !addressReady(input)) return 'profile'
  if (!input.hasDiagnostico) return 'diagnosis'
  return 'instructions'
}

export function canCompleteOnboarding(input: OnboardingResumeInput): { ok: boolean; missing: string[] } {
  const missing: string[] = []
  if (!input.welcomeVideoSeen) missing.push('video')
  if (digitsOnly(input.phone).length < 10) missing.push('phone')
  if (!addressReady(input)) missing.push('cep')
  if (!input.hasDiagnostico) missing.push('diagnostico')
  if (!instructionsDone(input)) missing.push('instructions')
  return { ok: missing.length === 0, missing }
}

/** Ordered walkthrough: welcome → contact → diagnosis → initial instructions (panorama clip). */
export const ONBOARDING_WALKTHROUGH: ReadonlyArray<{
  step: OnboardingStep
  collects: string[]
  persistsIn: string
}> = [
  { step: 'video', collects: ['vídeo de boas-vindas'], persistsIn: 'welcomeVideoSeen' },
  { step: 'profile', collects: ['telefone', 'CEP', 'logradouro', 'número', 'bairro', 'município', 'UF'], persistsIn: 'perfil' },
  {
    step: 'diagnosis',
    collects: ['renda fixa', 'parcela de dívida', 'patrimônio', 'projeto de vida'],
    persistsIn: 'jornadaDiagnostico',
  },
  { step: 'instructions', collects: ['instruções iniciais'], persistsIn: 'onboardingCompleted' },
]

export function digitsOnly(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '')
}
