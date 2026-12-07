import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { aiApi, entriesApi, familyApi, monthsApi, type VoiceCommand, type VoiceEntryDraft, type VoiceTurn } from '../api/finance'
import { useAuth } from '../auth/AuthProvider'
import { errorMessage, currentCompetence, dateToApi, formatCompetence, formatDate, formatMoney } from '../lib/format'
import { isIosApp, isNativeApp } from '../lib/platform'
import {
  IAN_MATURITY_CHANGED,
  IAN_VOICE_CHANGED,
  IAN_VOICES,
  getIanAge,
  getIanVoice,
  ianPortrait,
  setIanVoice,
  speakPt,
  stopSpeaking,
  type IanVoiceId,
} from '../lib/speakPt'
import { commitVoiceEntry, fillAporteCategory, prefetchVoiceCatalog, resolveSpokenDate, unknownCategoryMessage, unknownProjectMessage } from '../lib/voiceEntry'
import {
  absorb,
  emptyBudget,
  emptyEntry,
  looksLikeBudget,
  fromDraft,
  looksLikeEntry,
  looksLikeNavigation,
  missingPrompt,
  missingSlots,
  toDraft,
  type SpokenEntry,
} from '../lib/voiceInterview'
import { isVoiceRoute } from '../lib/voiceRoutes'
import { beginVoiceSession, clearVoiceDraft, clearVoiceFill, isCancelPhrase, publishVoiceFill, setVoiceDraft, speechRecognitionAvailable, type VoiceSessionHandle } from '../lib/voiceDraft'
import { startVoiceVisualizer } from '../lib/voiceVisualizer'
import { isVoiceMicActive, stripWakeName } from '../lib/voiceLaunch'
import { loadPendingVoiceAction, savePendingVoiceAction, type PendingVoiceAction } from '../lib/voicePending'
import {
  COMPANION_LISTEN_MODES,
  WAKE_MODE_IDLE_MS,
  afterConversation,
  canCompanionListen,
  parseCompanionControl,
  setCompanionMuted,
  setListenMode,
} from '../lib/companionPrefs'
import { useCompanionPrefs } from '../hooks/useCompanionPrefs'
import { VoiceOscillator } from './VoiceOscillator'
import styles from './IanFloatingChat.module.css'

function foldPhrase(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function isYesPhrase(text: string): boolean {
  const spoken = foldPhrase(text)
  return ['sim', 'confirma', 'confirmo', 'confirmado', 'pode', 'isso', 'ok', 'ta', 'certo', 'pode ser', 'sim confirma', 'sim pode'].includes(spoken)
}

function isApprovePhrase(text: string): boolean {
  const spoken = foldPhrase(text)
  return isYesPhrase(text) || spoken === 'aprovo' || spoken === 'aprovado' || spoken === 'pode lancar' || spoken === 'pode gravar'
}

function reviewSpeech(entry: SpokenEntry): string {
  const kind = entry.type === 'Income' ? 'receita' : 'despesa'
  const when = formatDate(dateToApi(resolveSpokenDate(entry.date)))
  const value = entry.amount == null ? '' : formatMoney(entry.amount)
  return `O que você me pediu para lançar é isto: ${kind}, ${value}, ${entry.description}, categoria ${entry.categoryName}, conta ${entry.accountName}, data ${when}. Você aprova o lançamento?`
}

function isNoPhrase(text: string): boolean {
  const spoken = foldPhrase(text)
  return ['nao', 'negativo', 'outra', 'outro', 'errei', 'errado', 'volta', 'nenhuma', 'nenhum'].includes(spoken)
}

function isDonePhrase(text: string): boolean {
  const spoken = foldPhrase(text)
  return [
    'nao',
    'nada',
    'nada mais',
    'nao precisa',
    'nao obrigado',
    'nao obrigada',
    'obrigado',
    'obrigada',
    'valeu',
    'era so',
    'era so isso',
    'so isso',
    'somente isso',
    'pode parar',
    'pode encerrar',
    'podemos encerrar',
    'podemos encerrar por aqui',
    'encerrar por aqui',
    'encerra',
    'encerrar',
    'fecha',
    'pode fechar',
    'tchau',
    'dispenso',
    'por enquanto nao',
    'pronto',
  ].includes(spoken)
}

function matchCategoryOption(spoken: string, names: string[]): string | null {
  const needle = foldPhrase(spoken)
  if (!needle) {
    return null
  }
  const exact = names.filter((name) => foldPhrase(name) === needle)
  if (exact.length === 1) {
    return exact[0]
  }
  const partial = names.filter((name) => {
    const folded = foldPhrase(name)
    return folded.includes(needle) || needle.includes(folded)
  })
  return partial.length === 1 ? partial[0] : null
}

const WAKE_IDLE_MS = 10_000

type LastVoiceEntry = { id: string; draft: VoiceEntryDraft }

/** Spoken e-mail ("fulano arroba gmail ponto com") to a plain address, or null. */
function spokenEmail(text: string): string | null {
  const joined = foldPhrase(text)
    .replace(/\s+arroba\s+/g, '@')
    .replace(/\s+ponto\s+/g, '.')
    .replace(/\s+/g, '')
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(joined) ? joined : null
}

/** Caption on screen long enough to read: about 60 ms per character, 4 to 15 seconds. */
function captionMs(text: string): number {
  return Math.min(15_000, Math.max(4_000, text.length * 60))
}

/**
 * Ian / Clara. Portrait always; with `voiceEnabled` on the profile it is the full mic session,
 * narrowed on this device by the listen mode (off, tap, wake) and the mute switch.
 * A touch opens one conversation; in wake mode the name ("Ian" / "Clara") also opens one.
 */
export function IanFloatingChat() {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const { pathname } = useLocation()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [voiceEnabled, setVoiceEnabled] = useState(false)
  const { listenMode, muted } = useCompanionPrefs()
  const listenModeRef = useRef(listenMode)
  listenModeRef.current = listenMode
  const mutedRef = useRef(muted)
  mutedRef.current = muted
  const listenAllowed = canCompanionListen(voiceEnabled, listenMode)
  const listenAllowedRef = useRef(listenAllowed)
  listenAllowedRef.current = listenAllowed
  const [caption, setCaption] = useState<string | null>(null)
  const captionTimer = useRef<number | null>(null)
  const wakeTimer = useRef<number | null>(null)
  const [active, setActive] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [voiceId, setVoiceId] = useState<IanVoiceId>(() => getIanVoice().id)
  const voiceIdRef = useRef<IanVoiceId>(voiceId)
  voiceIdRef.current = voiceId
  const [, setMaturityTick] = useState(0)
  const touchOpenedRef = useRef(false)
  const actionRef = useRef<PendingVoiceAction | null>(null)
  const lastVoiceEntryRef = useRef<LastVoiceEntry | null>(null)
  const onPhraseRef = useRef<(phrase: string) => void>(() => undefined)
  const [modStatus, setModStatus] = useState<'Lendo dados' | 'registrando' | 'aguarde' | null>(null)
  const [categoryOptions, setCategoryOptions] = useState<string[]>([])
  const [categoryChoice, setCategoryChoice] = useState<string | null>(null)
  const [categoryBox, setCategoryBox] = useState<{ left: number; top: number } | null>(null)
  const categoryPopRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuBox, setMenuBox] = useState<{ left: number; top: number; below: boolean } | null>(null)
  const categoryOptionsRef = useRef<string[]>([])
  const categoryChoiceRef = useRef<string | null>(null)
  const setModStatusRef = useRef(setModStatus)
  setModStatusRef.current = setModStatus
  const levelsRef = useRef<number[]>(Array.from({ length: 16 }, () => 0.12))
  const sessionRef = useRef<VoiceSessionHandle | null>(null)
  const stopVisualizer = useRef<(() => void) | null>(null)
  const pendingRef = useRef<SpokenEntry | null>(null)
  const reviewRef = useRef<SpokenEntry | null>(null)
  const confirmRef = useRef(true)
  const [review, setReview] = useState<SpokenEntry | null>(null)
  const followUpRef = useRef(false)
  const idleTimer = useRef<number | null>(null)
  const idleAsked = useRef(false)
  const optionSlotRef = useRef<'categoryName' | 'projectName'>('categoryName')
  const [optionTitle, setOptionTitle] = useState('Encontrei essas categorias')
  const historyRef = useRef<VoiceTurn[]>([])
  const turnGen = useRef(0)
  const entryEpoch = useRef(0)
  const activeRef = useRef(false)
  const micOnRef = useRef(false)
  const openListeningRef = useRef<() => void>(() => undefined)
  /** Set by the `conora:voice-phrase` test hook so automation works without SpeechRecognition. */
  const testHookRef = useRef(false)
  const speechOk = speechRecognitionAvailable()
  const spokenNameRef = useRef('')

  useEffect(() => {
    void aiApi.voiceUser()
      .then((user) => {
        spokenNameRef.current = user.firstName?.trim() || ''
      })
      .catch(() => undefined)
    let alive = true
    const loadProfile = () => {
      void familyApi.profile()
        .then((profile) => {
          if (!alive) {
            return
          }
          confirmRef.current = profile.voiceEntryConfirm !== false
          const micActive = isVoiceMicActive(profile.voiceEnabled)
          setVoiceEnabled(micActive)
          if (!micActive) {
            setPendingAction(null)
          } else if (!actionRef.current) {
            // A confirm asked before a mic failure / reload is still waiting for its answer.
            actionRef.current = loadPendingVoiceAction()
          }
        })
        .catch(() => undefined)
    }
    loadProfile()
    window.addEventListener('conora:profile-changed', loadProfile)
    return () => {
      alive = false
      window.removeEventListener('conora:profile-changed', loadProfile)
    }
  }, [])

  useEffect(() => {
    if (!listenAllowed && activeRef.current) {
      stopSession()
    }
  }, [listenAllowed])

  // Leaving the screen (other app, locked phone, closed tab) always releases the mic.
  useEffect(() => {
    const release = () => {
      if (activeRef.current) {
        stopSession()
      }
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        release()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', release)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', release)
    }
  }, [])

  useEffect(() => {
    const refresh = () => setMaturityTick((tick) => tick + 1)
    window.addEventListener(IAN_MATURITY_CHANGED, refresh)
    return () => window.removeEventListener(IAN_MATURITY_CHANGED, refresh)
  }, [])

  useEffect(() => {
    function onVoice() {
      setVoiceId(getIanVoice().id)
    }
    window.addEventListener(IAN_VOICE_CHANGED, onVoice)
    return () => window.removeEventListener(IAN_VOICE_CHANGED, onVoice)
  }, [])

  function withName(text: string): string {
    const name = spokenNameRef.current
    const line = text.trim()
    if (!name || !line || line.toLowerCase().includes(name.toLowerCase())) {
      return line
    }
    return `${name}, ${line}`
  }

  useEffect(() => {
    setAnchor(document.getElementById('conora-voice-center') ?? document.getElementById('conora-voice-header'))
    setChoosing(false)
  }, [pathname])

  useEffect(() => {
    if (!anchor || categoryOptions.length === 0) {
      setCategoryBox(null)
      return
    }
    const place = () => {
      const rect = anchor.getBoundingClientRect()
      const pop = categoryPopRef.current
      const halfW = (pop?.offsetWidth ?? 288) / 2
      const halfH = (pop?.offsetHeight ?? 240) / 2
      const margin = 8
      const rawLeft = rect.left + rect.width / 2
      const rawTop = rect.top + rect.height / 2
      const left = Math.min(window.innerWidth - halfW - margin, Math.max(halfW + margin, rawLeft))
      const top = Math.min(window.innerHeight - halfH - margin, Math.max(halfH + margin, rawTop))
      setCategoryBox((current) =>
        current && Math.abs(current.left - left) < 1 && Math.abs(current.top - top) < 1
          ? current
          : { left, top },
      )
    }
    place()
    const frame = window.requestAnimationFrame(place)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [anchor, categoryOptions])

  // The companion menu lives on the page (the home circle clips its own children): above the
  // portrait when there is room, otherwise below it. A touch outside closes it.
  useEffect(() => {
    // Closed: nothing to place (the menu only renders while choosing).
    if (!anchor || !choosing) {
      return
    }
    const place = () => {
      const rect = anchor.getBoundingClientRect()
      const menu = menuRef.current
      const halfW = (menu?.offsetWidth ?? 240) / 2
      const height = menu?.offsetHeight ?? 200
      const margin = 8
      const left = Math.min(window.innerWidth - halfW - margin, Math.max(halfW + margin, rect.left + rect.width / 2))
      const below = rect.top - height - margin < margin
      const top = below ? rect.bottom + margin : rect.top - margin
      setMenuBox((current) =>
        current && current.below === below && Math.abs(current.left - left) < 1 && Math.abs(current.top - top) < 1
          ? current
          : { left, top, below },
      )
    }
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (target && (menuRef.current?.contains(target) || anchor.contains(target))) {
        return
      }
      setChoosing(false)
    }
    place()
    const frame = window.requestAnimationFrame(place)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    document.addEventListener('pointerdown', closeOutside)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      document.removeEventListener('pointerdown', closeOutside)
    }
  }, [anchor, choosing])

  useEffect(() => {
    const open = () => openListeningRef.current()
    window.addEventListener('conora:open-voice', open)
    return () => window.removeEventListener('conora:open-voice', open)
  }, [])

  // Test hook (localhost UI automation): feeds a phrase through the same path as the mic.
  useEffect(() => {
    const onTestPhrase = (event: Event) => {
      const text = (event as CustomEvent<{ text?: string }>).detail?.text?.trim()
      if (!text || !listenAllowedRef.current) {
        return
      }
      testHookRef.current = true
      openListeningRef.current()
      if (!activeRef.current) {
        return
      }
      touchOpenedRef.current = true
      onPhraseRef.current(text)
    }
    window.addEventListener('conora:voice-phrase', onTestPhrase)
    return () => window.removeEventListener('conora:voice-phrase', onTestPhrase)
  }, [])

  useEffect(() => {
    return () => {
      if (idleTimer.current) {
        window.clearTimeout(idleTimer.current)
      }
      if (wakeTimer.current) {
        window.clearTimeout(wakeTimer.current)
      }
      if (captionTimer.current) {
        window.clearTimeout(captionTimer.current)
      }
      activeRef.current = false
      sessionRef.current?.cancel()
      stopVisualizer.current?.()
      stopSpeaking()
    }
  }, [])

  /** Sets or clears the pending confirm and mirrors it to sessionStorage (survives a mic failure). */
  function setPendingAction(action: PendingVoiceAction | null) {
    actionRef.current = action
    savePendingVoiceAction(action)
  }

  function stopVisualizerNow() {
    stopVisualizer.current?.()
    stopVisualizer.current = null
  }

  function clearIdle() {
    if (idleTimer.current) {
      window.clearTimeout(idleTimer.current)
      idleTimer.current = null
    }
  }

  function clearWakeTimer() {
    if (wakeTimer.current) {
      window.clearTimeout(wakeTimer.current)
      wakeTimer.current = null
    }
  }

  /** Wake mode: the mic closes by itself when nobody calls the companion for a while. */
  function armWakeTimer() {
    if (wakeTimer.current) {
      return
    }
    wakeTimer.current = window.setTimeout(() => {
      wakeTimer.current = null
      if (activeRef.current && !awaitingAnswer() && !touchOpenedRef.current) {
        stopSession()
      }
    }, WAKE_MODE_IDLE_MS)
  }

  /** Muted reply: shown as text beside the portrait instead of spoken. */
  function showCaption(text: string) {
    if (captionTimer.current) {
      window.clearTimeout(captionTimer.current)
    }
    setCaption(text)
    captionTimer.current = window.setTimeout(() => {
      captionTimer.current = null
      setCaption(null)
    }, captionMs(text))
  }

  /** Spoken line outside a conversation turn (greeting, mic error), muted-aware. */
  function voiceOut(text: string, voice?: IanVoiceId): Promise<void> {
    if (mutedRef.current) {
      showCaption(text)
      return Promise.resolve()
    }
    return speakPt(text, voice)
  }

  /** True while a question is open: review, entry slots, follow-up, category pick or action confirm. */
  function awaitingAnswer(): boolean {
    return Boolean(
      reviewRef.current
      || pendingRef.current
      || followUpRef.current
      || actionRef.current
      || categoryOptionsRef.current.length > 0,
    )
  }

  function armIdle() {
    clearIdle()
    if (!activeRef.current || !micOnRef.current) {
      return
    }
    // Waiting for the name (wake mode): open until closed or until the wake timer lapses.
    if (!awaitingAnswer() && !touchOpenedRef.current) {
      if (afterConversation(listenModeRef.current) === 'wake') {
        armWakeTimer()
      } else {
        stopSession()
      }
      return
    }
    idleTimer.current = window.setTimeout(() => {
      void onIdle()
    }, WAKE_IDLE_MS)
  }

  async function onIdle() {
    if (!activeRef.current || !micOnRef.current || reviewRef.current) {
      return
    }
    if (!awaitingAnswer()) {
      // Touch window lapsed without a phrase: tap mode releases the mic, wake mode waits for the name.
      touchOpenedRef.current = false
      setModStatusRef.current(null)
      if (afterConversation(listenModeRef.current) === 'close') {
        stopSession()
      } else {
        armWakeTimer()
      }
      return
    }
    if (idleAsked.current) {
      stopSession()
      return
    }
    idleAsked.current = true
    followUpRef.current = true
    clearCategoryPick()
    const turn = ++turnGen.current
    sessionRef.current?.pause()
    try {
      await say('Deseja mais alguma coisa ou podemos encerrar por aqui?')
    } finally {
      if (turn === turnGen.current && activeRef.current && micOnRef.current) {
        setModStatusRef.current(null)
        sessionRef.current?.resume()
        armIdle()
      }
    }
  }

  function showCategoryOptions(names: string[], slot: 'categoryName' | 'projectName' = 'categoryName') {
    const next = names.slice(0, 4)
    optionSlotRef.current = slot
    categoryOptionsRef.current = next
    categoryChoiceRef.current = null
    setOptionTitle(slot === 'projectName' ? 'Encontrei esses projetos' : 'Encontrei essas categorias')
    setCategoryOptions(next)
    setCategoryChoice(null)
  }

  function clearCategoryPick() {
    categoryOptionsRef.current = []
    categoryChoiceRef.current = null
    setCategoryOptions([])
    setCategoryChoice(null)
  }

  function stopSession() {
    activeRef.current = false
    micOnRef.current = false
    setActive(false)
    setChoosing(false)
    clearCategoryPick()
    pendingRef.current = null
    reviewRef.current = null
    // × button, goodbye, voice turned off: the pending confirm is dropped for good.
    setPendingAction(null)
    touchOpenedRef.current = false
    setReview(null)
    followUpRef.current = false
    idleAsked.current = false
    clearIdle()
    clearWakeTimer()
    historyRef.current = []
    turnGen.current += 1
    sessionRef.current?.cancel()
    sessionRef.current = null
    setModStatusRef.current(null)
    stopVisualizerNow()
    stopSpeaking()
  }

  /**
   * Conversation over. The turn's armIdle then releases the mic (tap mode) or waits for the
   * companion name again (wake mode).
   */
  function backToWake() {
    touchOpenedRef.current = false
    followUpRef.current = false
    idleAsked.current = false
    // The interview of an unfinished entry ends with the conversation; the form draft stays.
    pendingRef.current = null
    clearCategoryPick()
    setPendingAction(null)
    historyRef.current = []
    clearIdle()
  }

  function ensureSession() {
    if (sessionRef.current) {
      return
    }
    // Without SpeechRecognition (common in automation): silent handle so confirms survive.
    if (!speechRecognitionAvailable()) {
      sessionRef.current = {
        pause() {},
        resume() {},
        cancel() {
          sessionRef.current = null
        },
        armBarge() {},
      }
      return
    }
    sessionRef.current = beginVoiceSession({
      onActivity: () => {
        if (awaitingAnswer() || touchOpenedRef.current) {
          setModStatusRef.current('Lendo dados')
        }
        armIdle()
      },
      onBarge: () => {
        turnGen.current += 1
        stopSpeaking()
        setModStatusRef.current('Lendo dados')
      },
      onPhrase: (phrase) => onPhraseRef.current(phrase),
      onError: (message) => {
        // Drop the broken mic handle; keep pending confirms / wake for retry or test hook.
        sessionRef.current?.cancel()
        sessionRef.current = null
        micOnRef.current = false
        stopVisualizerNow()
        void voiceOut(message)
      },
    })
  }

  /** Wake-name gate, then the normal turn. Always called through onPhraseRef so state is fresh. */
  function onPhrase(raw: string) {
    let phrase = raw
    if (!awaitingAnswer()) {
      const stripped = stripWakeName(raw, voiceIdRef.current)
      if (stripped === null && !touchOpenedRef.current) {
        // Ambient phrase, not for us: keep listening for the name.
        setModStatusRef.current(null)
        sessionRef.current?.resume()
        return
      }
      phrase = stripped ?? raw
    }
    // The touch window is used up by this phrase; handlers reopen it when they expect one without the name.
    touchOpenedRef.current = false
    clearIdle()
    clearWakeTimer()
    idleAsked.current = false
    const turn = ++turnGen.current
    sessionRef.current?.pause()
    void (async () => {
      try {
        if (!phrase.trim()) {
          // Only the name was said: one phrase without the name.
          touchOpenedRef.current = true
          await say('Pode falar.')
        } else {
          await handleUtterance(phrase)
        }
      } catch (caught: unknown) {
        await say(errorMessage(caught))
      } finally {
        if (turn === turnGen.current && activeRef.current && micOnRef.current) {
          setModStatusRef.current(null)
          sessionRef.current?.resume()
          armIdle()
        }
      }
    })()
  }
  onPhraseRef.current = onPhrase

  function startMic() {
    if (!listenAllowedRef.current) {
      return
    }
    if (!speechOk && !testHookRef.current) {
      void voiceOut('Este navegador não liberou o microfone.')
      return
    }
    stopSpeaking()
    micOnRef.current = true
    stopVisualizerNow()
    stopVisualizer.current = startVoiceVisualizer((levels) => {
      levelsRef.current = levels
    })
    ensureSession()
    sessionRef.current?.resume()
    armIdle()
  }

  function remember(role: VoiceTurn['role'], text: string) {
    const line = text.replace(/\s+/g, ' ').trim()
    if (!line) {
      return
    }
    historyRef.current = [...historyRef.current, { role, text: line }].slice(-12)
  }

  async function say(text: string) {
    clearIdle()
    if (!activeRef.current || !text.trim()) {
      return
    }
    const turn = turnGen.current
    const voiced = withName(text)
    remember('assistant', voiced)
    if (mutedRef.current) {
      showCaption(voiced)
      sessionRef.current?.pause()
      return
    }
    setModStatusRef.current('aguarde')
    sessionRef.current?.armBarge(voiced)
    await speakPt(voiced)
    if (turn !== turnGen.current) {
      return
    }
    sessionRef.current?.pause()
  }

  function dropEntry() {
    entryEpoch.current += 1
    pendingRef.current = null
    clearCategoryPick()
    clearVoiceDraft()
    clearVoiceFill()
  }

  function pickCategory(name: string) {
    turnGen.current += 1
    const turn = turnGen.current
    categoryChoiceRef.current = name
    setCategoryChoice(name)
    stopSpeaking()
    void say(`Você escolheu a categoria ${name}. Confirma?`).finally(() => {
      if (turn === turnGen.current && activeRef.current && micOnRef.current) {
        setModStatusRef.current(null)
        sessionRef.current?.resume()
      }
    })
  }

  async function acceptCategory(name: string) {
    const slot = optionSlotRef.current
    clearCategoryPick()
    const entry = pendingRef.current ?? emptyEntry()
    entry[slot] = name
    entry.asked = null
    pendingRef.current = entry
    await finishEntry(entry)
  }

  function reveal(entry: SpokenEntry) {
    if (entry.type === 'ProjectContribution') {
      return
    }
    publishVoiceFill({
      type: entry.type,
      amount: entry.amount,
      date: entry.date,
      description: entry.description,
      categoryName: entry.categoryName,
      accountName: entry.accountName,
    })
  }

  async function setVoiceConfirm(enabled: boolean) {
    const profile = await familyApi.profile()
    await familyApi.updatePreferences({
      themeId: profile.themeId,
      quietMode: profile.quietMode,
      emailsEnabled: profile.emailsEnabled,
      whatsAppNoticesEnabled: profile.whatsAppNoticesEnabled !== false,
      reserveTargetMonths: profile.reserveTargetMonths,
      monthCloseDay: profile.monthCloseDay,
      includeAbsoluteValuesInRetrospective: profile.includeAbsoluteValuesInRetrospective,
      voiceEntryConfirm: enabled,
      voiceEnabled: profile.voiceEnabled === true,
      spendingTickerEnabled: profile.spendingTickerEnabled === true,
      budgetAlertPercent: profile.budgetAlertPercent ?? 70,
      photoEvolutionEnabled: profile.photoEvolutionEnabled !== false,
      homeJourneyTimelineEnabled: profile.homeJourneyTimelineEnabled !== false,
    })
    confirmRef.current = enabled
    await say(enabled
      ? 'Confirmação do lançamento por voz ligada.'
      : 'Confirmação do lançamento por voz desligada. O lançamento entra direto.')
  }

  async function approveReview() {
    const entry = reviewRef.current
    if (!entry) {
      return
    }
    reviewRef.current = null
    setReview(null)
    await commitPending(entry)
  }

  async function finishEntry(entry: SpokenEntry) {
    if (entry.type === 'ProjectContribution') {
      entry.type = 'Income'
    }
    await fillAporteCategory(entry)
    if (entry.projectName && !entry.categoryName) {
      const project = await unknownProjectMessage(entry.projectName)
      if (project) {
        entry.projectName = null
        entry.asked = 'projectName'
        pendingRef.current = entry
        if (project.names.length > 0) {
          showCategoryOptions(project.names, 'projectName')
        } else {
          clearCategoryPick()
        }
        reveal(entry)
        await say(project.message)
        return
      }
    }
    if (entry.categoryName) {
      const suggestion = await unknownCategoryMessage(toDraft(entry))
      if (suggestion) {
        entry.categoryName = null
        entry.asked = 'categoryName'
        pendingRef.current = entry
        if (suggestion.names.length > 0) {
          showCategoryOptions(suggestion.names)
        } else {
          clearCategoryPick()
        }
        reveal(entry)
        await say(suggestion.message)
        return
      }
    }
    clearCategoryPick()
    const slots = missingSlots(entry)
    if (slots.length > 0) {
      entry.asked = slots[0]
      pendingRef.current = entry
      reveal(entry)
      await say(missingPrompt(entry))
      return
    }
    entry.asked = null
    pendingRef.current = entry
    reveal(entry)
    if (confirmRef.current) {
      reviewRef.current = entry
      setReview({ ...entry })
      await say(reviewSpeech(entry))
      return
    }
    await commitPending(entry)
  }

  async function commitPending(entry: SpokenEntry) {
    const epoch = entryEpoch.current
    const draft = toDraft(entry)
    const result = await commitVoiceEntry(draft, () => setModStatusRef.current('registrando'))
    if (epoch !== entryEpoch.current || !activeRef.current) {
      return
    }
    pendingRef.current = null
    if (result.status === 'rejected') {
      for (const field of result.clear) {
        entry[field] = null
      }
      entry.asked = result.clear[0] ?? null
      pendingRef.current = entry
      reveal(entry)
      await say(result.message)
      return
    }
    if (result.status === 'saved') {
      clearVoiceFill()
      if (draft.kind !== 'budget' && result.id) {
        lastVoiceEntryRef.current = { id: result.id, draft: { ...draft } }
      }
      window.dispatchEvent(new CustomEvent('conora:voice-saved', { detail: { id: result.id } }))
      await offerMore('Gravei.')
      return
    }
    if (result.status === 'needs-form') {
      setVoiceDraft({ description: result.description, amount: result.amount })
      await say('Falta a conta bancária. Revise o lançamento e salve.')
      return
    }
    await say(result.message)
  }

  async function offerMore(done: string, question = 'Precisa de mais alguma coisa?') {
    followUpRef.current = true
    idleAsked.current = false
    const text = done.trim()
    await say(text ? `${text} ${question}` : question)
  }

  async function exitApp(reply: string) {
    await say(reply || 'Encerrando.')
    stopSession()
    if (isNativeApp() && !isIosApp()) {
      const { App } = await import('@capacitor/app')
      await App.exitApp()
      return
    }
    await logout()
    navigate('/login', { replace: true })
  }

  async function closeMonth(ym: string) {
    const gaps = await monthsApi.unpaid(ym)
    if (gaps.length > 0) {
      navigate(`/mes?competenceYm=${ym}`)
      await say('Há dívidas sem marcar neste mês. Marque na tela e feche por lá.')
      return
    }
    try {
      await monthsApi.close(ym, [])
    } catch (caught: unknown) {
      navigate(`/mes?competenceYm=${ym}`)
      await say(`${errorMessage(caught)} Confira na tela do mês.`)
      return
    }
    await offerMore(`Mês de ${formatCompetence(ym)} fechado.`)
  }

  async function repeatEntry() {
    const last = lastVoiceEntryRef.current
    if (!last) {
      await say('Não há lançamento recente por voz.')
      return
    }
    const result = await commitVoiceEntry({ ...last.draft }, () => setModStatusRef.current('registrando'))
    if (result.status === 'saved') {
      lastVoiceEntryRef.current = { id: result.id, draft: last.draft }
      window.dispatchEvent(new CustomEvent('conora:voice-saved', { detail: { id: result.id } }))
      await offerMore('Repeti o lançamento.')
      return
    }
    await say(result.status === 'needs-form' ? 'Não consegui repetir: falta a conta bancária.' : result.message)
  }

  async function undoEntry() {
    const last = lastVoiceEntryRef.current
    if (!last) {
      await say('Não há lançamento por voz para desfazer.')
      return
    }
    setModStatusRef.current('registrando')
    await entriesApi.remove(last.id)
    lastVoiceEntryRef.current = null
    window.dispatchEvent(new CustomEvent('conora:voice-saved', { detail: { id: last.id } }))
    await offerMore('Desfiz o último lançamento por voz.')
  }

  /** Runs the new voice actions. Returns false when the action is an entry/budget (handled by the caller). */
  async function runVoiceAction(command: VoiceCommand, reply: string): Promise<boolean> {
    switch (command.action) {
      case 'exit-app':
        await exitApp(reply)
        return true
      case 'close-month': {
        const ym = command.competenceYm?.trim() || currentCompetence()
        setPendingAction({ kind: 'close-month', ym })
        await say(reply || `Fechar o mês de ${formatCompetence(ym)}? Confirma?`)
        return true
      }
      case 'repeat-entry':
        await repeatEntry()
        return true
      case 'undo-entry':
        await undoEntry()
        return true
      case 'invite-family': {
        const email = command.email?.trim()
        if (email) {
          setPendingAction({ kind: 'invite-family', email })
          await say(`Convidar ${email} para a família. Confirma?`)
        } else {
          setPendingAction({ kind: 'invite-email' })
          await say(reply || 'Qual o e-mail da pessoa que você quer convidar?')
        }
        return true
      }
      default:
        return false
    }
  }

  /** Answer to a pending confirm / e-mail question from runVoiceAction. */
  async function answerAction(spoken: string) {
    const action = actionRef.current
    if (!action) {
      return
    }
    if (isNoPhrase(spoken) || isCancelPhrase(spoken)) {
      setPendingAction(null)
      await say('Certo, não vou fazer isso.')
      backToWake()
      return
    }
    if (action.kind === 'invite-email') {
      const email = spokenEmail(spoken)
      if (!email) {
        await say('Não entendi o e-mail. Fale de novo ou diga cancelar.')
        return
      }
      setPendingAction({ kind: 'invite-family', email })
      await say(`Convidar ${email} para a família. Confirma?`)
      return
    }
    if (!isYesPhrase(spoken)) {
      await say('Diga sim para confirmar ou não para cancelar.')
      return
    }
    // Confirmed: clear before running so success or failure never leaves a stale confirm behind.
    setPendingAction(null)
    if (action.kind === 'close-month') {
      await closeMonth(action.ym)
      return
    }
    await familyApi.invite(action.email)
    await offerMore(`Convite enviado para ${action.email}.`)
  }

  async function handleUtterance(text: string) {
    const spoken = text.trim()
    if (!spoken || !activeRef.current) {
      return
    }
    setModStatusRef.current('Lendo dados')
    const prior = historyRef.current.slice()
    remember('user', spoken)
    const folded = foldPhrase(spoken)

    const control = parseCompanionControl(spoken)
    if (control === 'stop-listening') {
      await say('Certo, parei de ouvir.')
      stopSession()
      return
    }
    if (control === 'mute' || control === 'unmute') {
      const mute = control === 'mute'
      mutedRef.current = mute
      setCompanionMuted(mute)
      await say(mute ? 'Certo, vou responder por escrito.' : 'Certo, voltei a falar.')
      return
    }

    if (/\b(desabilitar|desligar|desativar)\b/.test(folded) && /\bconfirmac/.test(folded)) {
      await setVoiceConfirm(false)
      return
    }
    if (/\b(habilitar|ligar|ativar)\b/.test(folded) && /\bconfirmac/.test(folded)) {
      await setVoiceConfirm(true)
      return
    }
    if (reviewRef.current) {
      if (isCancelPhrase(spoken)) {
        reviewRef.current = null
        setReview(null)
        dropEntry()
        await say('Lançamento cancelado.')
        backToWake()
        return
      }
      if (/^corrig/.test(folded)) {
        await say('Pode corrigir.')
        return
      }
      if (isApprovePhrase(spoken)) {
        await approveReview()
        return
      }
      const next = absorb(reviewRef.current, spoken)
      reviewRef.current = null
      setReview(null)
      await finishEntry(next)
      return
    }

    if (actionRef.current) {
      await answerAction(spoken)
      return
    }

    if (followUpRef.current) {
      followUpRef.current = false
      idleAsked.current = false
      if (isDonePhrase(spoken)) {
        await say('Certo.')
        backToWake()
        return
      }
      if (isYesPhrase(spoken)) {
        touchOpenedRef.current = true
        await say('Pode falar.')
        return
      }
      dropEntry()
    }

    if (categoryOptionsRef.current.length > 0) {
      if (categoryChoiceRef.current && isYesPhrase(spoken)) {
        await acceptCategory(categoryChoiceRef.current)
        return
      }
      if (categoryChoiceRef.current && isNoPhrase(spoken)) {
        categoryChoiceRef.current = null
        setCategoryChoice(null)
        await say('Qual categoria você escolhe?')
        return
      }
      const hit = matchCategoryOption(spoken, categoryOptionsRef.current)
      if (hit) {
        pickCategory(hit)
        return
      }
    }
    if (isCancelPhrase(spoken)) {
      dropEntry()
      await say('Lançamento cancelado.')
      backToWake()
      return
    }
    if (pendingRef.current && !looksLikeNavigation(spoken)) {
      const next = absorb(pendingRef.current, spoken)
      pendingRef.current = next
      await finishEntry(next)
      return
    }
    if (!looksLikeNavigation(spoken) && looksLikeBudget(spoken)) {
      await finishEntry(absorb(emptyBudget(), spoken))
      return
    }
    if (!looksLikeNavigation(spoken) && looksLikeEntry(spoken)) {
      await finishEntry(absorb(emptyEntry(), spoken))
      return
    }
    pendingRef.current = null

    const command = await aiApi.voice(spoken, currentCompetence(), prior, voiceIdRef.current)
    if (!activeRef.current) {
      return
    }
    const reply = command.reply?.trim() ?? ''
    if (/limite de chamadas foi consumido/i.test(reply)) {
      await say(reply)
      stopSession()
      return
    }
    if (command.intent === 'action' && command.action && await runVoiceAction(command, reply)) {
      return
    }
    if (command.intent === 'navigate' && isVoiceRoute(command.route)) {
      navigate(command.route)
      await offerMore(command.reply || 'Abrindo a tela.')
      return
    }
    if (command.intent === 'ask' && isVoiceRoute(command.route)) {
      navigate(command.route)
    }
    if (foldPhrase(reply).includes('so posso ajudar com a sua conta')) {
      // Off-topic / scope reply: answer only, no follow-up question.
      await say(reply)
      return
    }
    if (command.intent === 'action' && command.action === 'create-budget' && command.entry) {
      const next = absorb(fromDraft({ ...command.entry, kind: 'budget' }), spoken)
      next.kind = 'budget'
      await finishEntry(next)
      return
    }
    if (command.intent === 'action' && command.action === 'create-entry' && command.entry) {
      const next = absorb(fromDraft(command.entry), spoken)
      await finishEntry(next)
      return
    }
    if (/em que posso ajudar/i.test(reply)) {
      followUpRef.current = true
      idleAsked.current = false
      await say(reply)
      return
    }
    await offerMore(reply || 'Bom dia! Em que posso ajudar?')
  }

  function greetAndListen(next: IanVoiceId) {
    const label = IAN_VOICES.find((voice) => voice.id === next)?.label ?? 'Ian'
    const turn = turnGen.current
    const name = spokenNameRef.current
    void say(name ? `Olá, ${name}. Eu sou o ${label}.` : `Olá, eu sou o ${label}.`).finally(() => {
      if (turn === turnGen.current && activeRef.current && micOnRef.current) {
        setModStatusRef.current(null)
        sessionRef.current?.resume()
      }
    })
  }

  /** Touch / open-voice event: listens for one phrase that does not need the name. */
  function openListening() {
    if (!listenAllowedRef.current) {
      return
    }
    touchOpenedRef.current = true
    if (activeRef.current && micOnRef.current) {
      stopSpeaking()
      setModStatusRef.current(null)
      sessionRef.current?.resume()
      armIdle()
      return
    }
    activeRef.current = true
    setActive(true)
    setChoosing(false)
    prefetchVoiceCatalog()
    startMic()
  }
  openListeningRef.current = openListening

  function selectVoice(next: IanVoiceId) {
    setChoosing(false)
    if (next === voiceId) {
      return
    }
    setVoiceId(next)
    setIanVoice(next)
    const label = IAN_VOICES.find((voice) => voice.id === next)?.label ?? 'Ian'
    if (activeRef.current) {
      greetAndListen(next)
      return
    }
    const name = spokenNameRef.current
    void voiceOut(name ? `Olá, ${name}. Eu sou o ${label}.` : `Olá, eu sou o ${label}.`, next)
  }

  function selectListenMode(mode: typeof listenMode) {
    listenModeRef.current = mode
    setListenMode(mode)
    if (!activeRef.current) {
      return
    }
    if (mode === 'off') {
      stopSession()
    } else if (mode === 'tap' && !awaitingAnswer() && !touchOpenedRef.current) {
      // Was waiting for the name: tap mode does not keep the mic open.
      stopSession()
    }
  }

  function toggleMuted() {
    const next = !mutedRef.current
    mutedRef.current = next
    setCompanionMuted(next)
    if (next) {
      stopSpeaking()
    }
  }

  if (!anchor) {
    return null
  }

  const compact = anchor.id === 'conora-voice-header'
  const age = getIanAge()
  const companion = IAN_VOICES.find((voice) => voice.id === voiceId)?.label ?? 'Ian'

  return (
    <>
    {createPortal(
    <div className={`${active ? styles.dockOpen : styles.dock}${compact ? ` ${styles.dockCompact}` : ''}`}>
      {!compact ? (
        <button
          type="button"
          className={styles.voiceChoose}
          aria-label="Escolher personagem"
          aria-expanded={choosing}
          onClick={() => setChoosing((open) => !open)}
        >
          Personagem
        </button>
      ) : null}
      {active ? (
        <button type="button" className={styles.close} aria-label="Parar de ouvir" onClick={stopSession}>
          ×
        </button>
      ) : null}
      {listenAllowed ? (
        <button
          type="button"
          className={active ? styles.agentOn : styles.agent}
          aria-label={`Falar com ${companion}`}
          aria-pressed={active}
          onClick={openListening}
        >
          <img className={styles.agentFace} src={ianPortrait(voiceId)} alt="" />
          {active ? (
            <span className={styles.agentMod}>
              {modStatus ? <span className={styles.modStatus}>{modStatus}</span> : null}
              <VoiceOscillator levelsRef={levelsRef} compact tone="cursor" />
            </span>
          ) : null}
        </button>
      ) : (
        <div
          className={styles.agent}
          role="img"
          aria-label={age === null ? companion : `${companion} · ${age === 0 ? 'bebê' : `${age} anos`}`}
        >
          <img className={styles.agentFace} src={ianPortrait(voiceId)} alt="" />
        </div>
      )}
    </div>,
    anchor,
    )}
    {!compact && choosing && menuBox
      ? createPortal(
        <div
          ref={menuRef}
          className={menuBox.below ? styles.menuBelow : styles.menu}
          style={{ left: menuBox.left, top: menuBox.top }}
          role="dialog"
          aria-label="Personagem"
        >
        <div className={styles.faces} role="group" aria-label="Escolher Ian ou Clara">
          <button
            type="button"
            className={voiceId === 'ian' ? styles.pickOn : styles.pick}
            aria-label="Ian"
            aria-pressed={voiceId === 'ian'}
            onClick={() => selectVoice('ian')}
          >
            <img className={styles.agentFace} src={ianPortrait('ian')} alt="" />
          </button>
          <button
            type="button"
            className={voiceId === 'clara' ? styles.pickOn : styles.pick}
            aria-label="Clara"
            aria-pressed={voiceId === 'clara'}
            onClick={() => selectVoice('clara')}
          >
            <img className={styles.agentFace} src={ianPortrait('clara')} alt="" />
          </button>
        </div>
        {voiceEnabled ? (
          <>
            <p className={styles.menuLabel} id="companion-listen-label">Ouvir</p>
            <div className={styles.segments} role="radiogroup" aria-labelledby="companion-listen-label">
              {COMPANION_LISTEN_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={listenMode === mode.id}
                  className={listenMode === mode.id ? styles.segmentOn : styles.segment}
                  onClick={() => selectListenMode(mode.id)}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <p className={styles.menuLabel} id="companion-reply-label">Responder</p>
            <div className={styles.segments} role="radiogroup" aria-labelledby="companion-reply-label">
              <button
                type="button"
                role="radio"
                aria-checked={!muted}
                className={!muted ? styles.segmentOn : styles.segment}
                onClick={() => (muted ? toggleMuted() : undefined)}
              >
                Falando
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={muted}
                className={muted ? styles.segmentOn : styles.segment}
                onClick={() => (muted ? undefined : toggleMuted())}
              >
                Por escrito
              </button>
            </div>
          </>
        ) : null}
        </div>,
        document.body,
      )
      : null}
    {caption
      ? createPortal(
        <div className={styles.caption} role="status" aria-live="polite">
          <img className={styles.captionFace} src={ianPortrait(voiceId)} alt="" />
          <p className={styles.captionText}>
            <strong>{companion}:</strong> {caption}
          </p>
        </div>,
        document.body,
      )
      : null}
    {categoryOptions.length > 0 && categoryBox
      ? createPortal(
        <div
          ref={categoryPopRef}
          className={styles.categoryPop}
          style={{ left: categoryBox.left, top: categoryBox.top }}
          role="dialog"
          aria-label={optionTitle}
        >
          <p className={styles.categoryPopTitle}>{optionTitle}</p>
          <div className={styles.categoryPopList}>
            {categoryOptions.map((name) => (
              <button
                key={name}
                type="button"
                className={categoryChoice === name ? styles.categoryPopOn : styles.categoryPopItem}
                aria-pressed={categoryChoice === name}
                onClick={() => pickCategory(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>,
        document.body,
      )
      : null}
    {review
      ? createPortal(
        <div className={styles.categoryPop} style={{ left: '50%', top: '42%' }} role="dialog" aria-label="Confirmar lançamento">
          <p className={styles.categoryPopTitle}>Confirmar lançamento</p>
          <div className={styles.categoryPopList}>
            <p className={styles.categoryPopItem}>{review.type === 'Income' ? 'Receita' : 'Despesa'}</p>
            <p className={styles.categoryPopItem}>{review.amount == null ? '' : formatMoney(review.amount)}</p>
            <p className={styles.categoryPopItem}>{review.description}</p>
            <p className={styles.categoryPopItem}>{review.categoryName}</p>
            <p className={styles.categoryPopItem}>{review.accountName}</p>
            <p className={styles.categoryPopItem}>{formatDate(dateToApi(resolveSpokenDate(review.date)))}</p>
          </div>
          <button type="button" className={styles.categoryPopOn} onClick={() => void approveReview()}>
            Aprovar
          </button>
          <button type="button" className={styles.categoryPopItem} onClick={() => void say('Pode corrigir.')}>
            Corrigir
          </button>
        </div>,
        document.body,
      )
      : null}
    </>
  )
}
