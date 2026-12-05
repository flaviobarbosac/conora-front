/**
 * Per-device controls of the Ian / Clara companion: how it listens and whether it speaks.
 * The account switch "Voz no Conora" (`voiceEnabled`) stays the master gate; these only
 * narrow it on this device, because the mic permission belongs to the device.
 */

/** off: portrait only. tap: one conversation per touch. wake: keeps listening for the name. */
export type CompanionListenMode = 'off' | 'tap' | 'wake'

export const COMPANION_LISTEN_MODES: ReadonlyArray<{ id: CompanionListenMode; label: string }> = [
  { id: 'off', label: 'Desligado' },
  { id: 'tap', label: 'Ao tocar' },
  { id: 'wake', label: 'Sempre' },
]

export const COMPANION_PREFS_CHANGED = 'conora.companionPrefsChanged'

/** Wake mode closes the mic after this long without a phrase meant for the companion. */
export const WAKE_MODE_IDLE_MS = 5 * 60_000

const LISTEN_KEY = 'conora.companionListen'
const MUTED_KEY = 'conora.companionMuted'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  window.dispatchEvent(new Event(COMPANION_PREFS_CHANGED))
}

export function getListenMode(): CompanionListenMode {
  const stored = read(LISTEN_KEY)
  return stored === 'off' || stored === 'wake' ? stored : 'tap'
}

export function setListenMode(mode: CompanionListenMode): void {
  write(LISTEN_KEY, mode)
}

export function isCompanionMuted(): boolean {
  return read(MUTED_KEY) === '1'
}

export function setCompanionMuted(muted: boolean): void {
  write(MUTED_KEY, muted ? '1' : '0')
}

/** Mic allowed: account switch on and this device not set to off. */
export function canCompanionListen(voiceEnabled: boolean, mode: CompanionListenMode): boolean {
  return voiceEnabled && mode !== 'off'
}

/** After a conversation ends: tap mode releases the mic, wake mode waits for the name again. */
export function afterConversation(mode: CompanionListenMode): 'close' | 'wake' {
  return mode === 'wake' ? 'wake' : 'close'
}

export type CompanionControl = 'stop-listening' | 'mute' | 'unmute'

function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Spoken controls of the companion itself, checked before any other command. */
export function parseCompanionControl(text: string): CompanionControl | null {
  const spoken = fold(text)
  if (!spoken) {
    return null
  }
  // "de" is required: "para ouvir" is a preposition ("fone para ouvir música"), not a command.
  if (/\b(para|pare|parar|chega) de (ouvir|escutar)\b/.test(spoken)
    || /\b(desliga|desligue|desligar|fecha|feche|fechar) (o )?microfone\b/.test(spoken)) {
    return 'stop-listening'
  }
  if (/\b(tira|tire|tirar|desliga|desligue|desligar|sai|saia|sair)\b.*\bmudo\b/.test(spoken)
    || /\b(volta|volte|voltar) a falar\b/.test(spoken)
    || /\bresponda falando\b/.test(spoken)) {
    return 'unmute'
  }
  if (/^(silencio|fica quieto|fica quieta|fique quieto|fique quieta)$/.test(spoken)
    || /\b(modo mudo|fica mudo|fica muda|fique mudo|fique muda|responda por escrito|so por escrito)\b/.test(spoken)) {
    return 'mute'
  }
  return null
}
