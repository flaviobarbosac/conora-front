/** Sent only while the onboarding wizard is open. The API uses it to name the phase. */
export const ONBOARDING_PHASE_HEADER = 'X-Conora-Onboarding-Phase'

let phase: string | null = null

export function setOnboardingPhaseHeader(value: string | null): void {
  phase = value && value.trim() ? value.trim() : null
}

export function onboardingPhaseHeader(): string | null {
  return phase
}
