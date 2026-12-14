import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { familyApi } from '../api/finance'
import { AddressFields } from '../components/AddressFields'
import { JornadaDiagnosticoWizard } from '../components/JornadaDiagnosticoWizard'
import { BrandLockup } from '../components/BrandLockup'
import { PageHeader } from '../components/PageHeader'
import { YoutubeEmbed } from '../components/YoutubeEmbed'
import { Button } from '../components/ui/Button'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { Field } from '../components/ui/Field'
import { useAction } from '../hooks/useAction'
import { useLoad } from '../hooks/useLoad'
import { useRegisterDirty } from '../hooks/useUnsavedChanges'
import {
  isJornadaDiagnosticoComplete,
  readJornadaDiagnostico,
} from '../lib/jornadaDiagnostico'
import {
  canCompleteOnboarding,
  digitsOnly,
  needsWelcomeVideoCatchUp,
  type OnboardingStep,
} from '../lib/onboardingFlow'
import { addressReady, formatCep, type AddressDraft } from '../lib/cep'
import {
  ONBOARDING_INSTRUCTIONS_VIDEO_ID,
  ONBOARDING_WELCOME_VIDEO_ID,
} from '../lib/onboardingVideos'
import { PushPermissionPanel } from '../components/PushPermissionPanel'
import { isMobileDevice } from '../lib/platform'
import { showSaveToast } from '../lib/saveToast'
import pageStyles from './pageStyles'
import onboardingStyles from './onboarding/onboarding.module.css'

const styles = { ...pageStyles, ...onboardingStyles }

type Step = OnboardingStep

const STEPS: { id: Step; title: string; hint: string }[] = [
  { id: 'video', title: 'Vídeo boas-vindas', hint: 'Um vídeo curto para começar.' },
  { id: 'profile', title: 'Seus dados', hint: 'Telefone e endereço completo.' },
  {
    id: 'diagnosis',
    title: 'Diagnóstico',
    hint: 'Você no comando do próximo passo. Quatro respostas simples.',
  },
  {
    id: 'instructions',
    title: 'Instruções iniciais',
    hint: 'Panorama rápido do Conora.',
  },
  {
    id: 'notifications',
    title: 'Avisos no celular',
    hint: 'Lembrete, resumo e avisos — no máximo dois por dia.',
  },
]

const STEP_ORDER: Step[] = ['video', 'profile', 'diagnosis', 'instructions', 'notifications']

function formatPhone(value: string): string {
  const d = digitsOnly(value).slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

const EMPTY_ADDRESS: AddressDraft = {
  cep: '',
  logradouro: '',
  numero: '',
  bairro: '',
  municipio: '',
  uf: '',
}

function addressFromProfile(data: {
  cep?: string | null
  logradouro?: string | null
  numero?: string | null
  bairro?: string | null
  municipio?: string | null
  uf?: string | null
}): AddressDraft {
  return {
    cep: data.cep ? formatCep(data.cep) : '',
    logradouro: data.logradouro ?? '',
    numero: data.numero ?? '',
    bairro: data.bairro ?? '',
    municipio: data.municipio ?? '',
    uf: data.uf ?? '',
  }
}

function AccordionSection({
  index,
  title,
  hint,
  unlocked,
  active,
  done,
  children,
}: {
  index: number
  title: string
  hint: string
  unlocked: boolean
  active: boolean
  done: boolean
  children?: ReactNode
}) {
  const tone = !unlocked
    ? styles.accordionLocked
    : active
      ? styles.accordionActive
      : done
        ? styles.accordionDone
        : styles.accordionItem

  return (
    <section className={tone} data-onboarding-step={STEPS[index - 1]?.id}>
      <header className={styles.accordionHeader}>
        <span className={styles.journeyIndex} aria-hidden>
          {index}
        </span>
        <span className={styles.journeyBody}>
          <strong>{title}</strong>
          <span className={styles.muted}>{hint}</span>
        </span>
      </header>
      {unlocked && active ? <div className={styles.accordionBody}>{children}</div> : null}
    </section>
  )
}

export function OnboardingPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  /** Replay / "modo teste" only in Vite DEV — ignored in production builds. */
  const replay = import.meta.env.DEV && searchParams.get('replay') === '1'
  const welcomeOnly = searchParams.get('welcome') === '1'
  const profile = useLoad(() => familyApi.profile(), [])
  const saveProfile = useAction()
  const complete = useAction()
  const seen = useAction()

  const [step, setStep] = useState<Step>('video')
  const [phone, setPhone] = useState('')
  const [savedPhone, setSavedPhone] = useState('')
  const [address, setAddress] = useState<AddressDraft>(EMPTY_ADDRESS)
  const [savedAddress, setSavedAddress] = useState<AddressDraft>(EMPTY_ADDRESS)
  const [welcomeSeen, setWelcomeSeen] = useState(false)
  const [welcomeEnded, setWelcomeEnded] = useState(false)
  const [instructionsSeen, setInstructionsSeen] = useState(false)
  const [instructionsEnded, setInstructionsEnded] = useState(false)
  const [hasDiagnostico, setHasDiagnostico] = useState(false)
  const [hydrated, setHydrated] = useState(false)

  const profileName = (profile.data?.name ?? '').trim()
  const profileReady =
    digitsOnly(profile.data?.phone ?? phone).length >= 10 && addressReady(profile.data ?? address)

  useEffect(() => {
    if (!profile.data || hydrated) return
    setPhone(profile.data.phone ? formatPhone(profile.data.phone) : '')
    setSavedPhone(profile.data.phone ? formatPhone(profile.data.phone) : '')
    const nextAddress = addressFromProfile(profile.data)
    setAddress(nextAddress)
    setSavedAddress(nextAddress)
    const videoOk = !!profile.data.welcomeVideoSeen
    const diagOk = isJornadaDiagnosticoComplete(readJornadaDiagnostico())
    if (videoOk) setWelcomeSeen(true)
    if (diagOk) setHasDiagnostico(true)

    if (replay) {
      setStep('video')
    } else if (!videoOk) {
      setStep('video')
    } else if (!addressReady(profile.data) || digitsOnly(profile.data.phone).length < 10) {
      setStep('profile')
    } else if (!diagOk) {
      setStep('diagnosis')
    } else {
      setStep('instructions')
    }
    setHydrated(true)
  }, [profile.data, hydrated, replay])

  const dirtyProfile =
    digitsOnly(phone) !== digitsOnly(savedPhone) ||
    JSON.stringify(address) !== JSON.stringify(savedAddress)
  useRegisterDirty('onboarding-profile', dirtyProfile)

  function unlockIndex(id: Step): number {
    return STEP_ORDER.indexOf(id)
  }

  function isUnlocked(id: Step): boolean {
    if (replay) return unlockIndex(id) <= unlockIndex(step)
    if (id === 'video') return true
    if (id === 'profile') return welcomeSeen || !!profile.data?.welcomeVideoSeen
    if (id === 'diagnosis') return (welcomeSeen || !!profile.data?.welcomeVideoSeen) && profileReady
    if (id === 'instructions') {
      return (welcomeSeen || !!profile.data?.welcomeVideoSeen) && profileReady && hasDiagnostico
    }
    return (
      (welcomeSeen || !!profile.data?.welcomeVideoSeen) &&
      profileReady &&
      hasDiagnostico &&
      instructionsSeen
    )
  }

  function acknowledgeVideoAndContinue() {
    setWelcomeSeen(true)
    setStep('profile')
    void seen.run(() => familyApi.markWelcomeVideoSeen()).then((ok) => {
      if (!ok) return
      window.dispatchEvent(new Event('conora:profile-changed'))
      profile.reload()
    })
  }

  async function saveContact(event: FormEvent) {
    event.preventDefault()
    if (!addressReady(address)) {
      saveProfile.setError('Informe um CEP válido e complete o endereço.')
      return
    }
    if (
      await saveProfile.run(() =>
        familyApi.updateProfile({
          name: profileName,
          phone: digitsOnly(phone),
          cep: digitsOnly(address.cep),
          logradouro: address.logradouro.trim(),
          numero: address.numero.trim() || 'S/N',
          bairro: address.bairro.trim(),
          municipio: address.municipio.trim(),
          uf: address.uf.trim(),
        }),
      )
    ) {
      setSavedPhone(formatPhone(phone))
      setSavedAddress(address)
      showSaveToast('Dados salvos.')
      window.dispatchEvent(new Event('conora:profile-changed'))
      profile.reload()
      setStep('diagnosis')
    }
  }

  async function finish(options?: { diagnosticoDone?: boolean; instructionsDone?: boolean }) {
    const diagnosticoDone = options?.diagnosticoDone ?? hasDiagnostico
    const instructionsDone = options?.instructionsDone ?? instructionsSeen
    const videoOk = welcomeSeen || !!profile.data?.welcomeVideoSeen
    const gate = canCompleteOnboarding({
      phone: profile.data?.phone ?? phone,
      cep: profile.data?.cep ?? address.cep,
      logradouro: profile.data?.logradouro ?? address.logradouro,
      numero: profile.data?.numero ?? address.numero,
      bairro: profile.data?.bairro ?? address.bairro,
      municipio: profile.data?.municipio ?? address.municipio,
      uf: profile.data?.uf ?? address.uf,
      welcomeVideoSeen: videoOk,
      hasDiagnostico: diagnosticoDone,
      instructionsSeen: instructionsDone,
    })
    if (!gate.ok) {
      if (gate.missing.includes('diagnostico')) {
        complete.setError('Responda o diagnóstico antes de entrar.')
        setStep('diagnosis')
      } else if (gate.missing.includes('video')) {
        complete.setError('Assista ao vídeo de boas-vindas antes de continuar.')
        setStep('video')
      } else if (gate.missing.includes('instructions')) {
        complete.setError('Assista às instruções iniciais antes de entrar.')
        setStep('instructions')
      } else {
        complete.setError('Informe um CEP válido e complete o endereço antes de entrar.')
        setStep('profile')
      }
      return
    }
    if (!(await complete.run(() => familyApi.completeOnboarding()))) {
      return
    }
    const prefs = profile.data
    if (prefs) {
      try {
        await familyApi.updatePreferences({
          themeId: prefs.themeId,
          quietMode: prefs.quietMode,
          emailsEnabled: prefs.emailsEnabled !== false,
          whatsAppNoticesEnabled: prefs.whatsAppNoticesEnabled !== false,
          reserveTargetMonths: prefs.reserveTargetMonths,
          monthCloseDay: prefs.monthCloseDay,
          includeAbsoluteValuesInRetrospective: prefs.includeAbsoluteValuesInRetrospective,
          voiceEntryConfirm: prefs.voiceEntryConfirm !== false,
          voiceEnabled: prefs.voiceEnabled === true,
          spendingTickerEnabled: prefs.spendingTickerEnabled === true,
          budgetAlertPercent: prefs.budgetAlertPercent ?? 70,
          photoEvolutionEnabled: prefs.photoEvolutionEnabled !== false,
          homeJourneyTimelineEnabled: true,
        })
      } catch {
        // Onboard already completed; home still defaults to showing the journey.
      }
    }
    window.dispatchEvent(new Event('conora:profile-changed'))
    showSaveToast('Onboard concluído.')
    navigate('/', { replace: true })
  }

  const catchUp = !replay && !!profile.data && needsWelcomeVideoCatchUp(profile.data)

  async function acknowledgeWelcome() {
    if (!(await seen.run(() => familyApi.markWelcomeVideoSeen()))) return
    window.dispatchEvent(new Event('conora:profile-changed'))
    navigate('/', { replace: true })
  }

  function finishFromInstructions() {
    setInstructionsSeen(true)
    if (!isMobileDevice()) {
      void finish({ instructionsDone: true })
      return
    }
    setStep('notifications')
  }

  useEffect(() => {
    if (!hydrated || step !== 'notifications' || isMobileDevice()) return
    void finish({ instructionsDone: true })
  }, [hydrated, step])

  if (welcomeOnly && !replay && !profile.data) {
    return <Loading />
  }

  if (profile.data?.onboardingCompleted && !replay && !catchUp) {
    return <Navigate to="/" replace />
  }

  if (catchUp && profile.data?.onboardingCompleted) {
    return (
      <div className={`${styles.page} ${styles.onboarding}`}>
        <PageHeader title="Bem-vindo ao Conora" kicker="Vídeo boas-vindas" />
        <section className={styles.section}>
          <div className={styles.closeRitual}>
            <YoutubeEmbed
              video={ONBOARDING_WELCOME_VIDEO_ID}
              title="Vídeo boas-vindas"
              data-onboarding-video="welcome-catchup"
              locked
              onEnded={() => setWelcomeEnded(true)}
            />
          </div>
          <ErrorText message={seen.error} />
          {welcomeEnded ? null : (
            <p className={styles.muted}>O continuar libera no fim do vídeo.</p>
          )}
          <div className={styles.formActions}>
            <Button disabled={!welcomeEnded || seen.busy} onClick={() => void acknowledgeWelcome()}>
              Continuar
            </Button>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className={`${styles.page} ${styles.onboarding}`}>
      <header className={styles.onboardHero}>
        <div className={styles.onboardHeroLine}>
          <BrandLockup size="auth" showOnra={false} />
          <h1 className={styles.onboardHeroTitle}>Bem-vindo ao Conora</h1>
        </div>
        <p className={styles.muted}>
          Conclua cada passo na ordem. O próximo só libera depois do anterior.
        </p>
      </header>

      <ErrorText message={profile.error ?? saveProfile.error ?? seen.error ?? complete.error} />
      {profile.loading && !profile.data ? <Loading /> : null}

      <div className={styles.accordion} aria-label="Passos do onboard">
        <AccordionSection
          index={1}
          title="Vídeo boas-vindas"
          hint="Um vídeo curto para começar."
          unlocked={isUnlocked('video')}
          active={step === 'video'}
          done={welcomeSeen || !!profile.data?.welcomeVideoSeen}
        >
          <div className={styles.closeRitual}>
            <YoutubeEmbed
              video={ONBOARDING_WELCOME_VIDEO_ID}
              title="Vídeo boas-vindas"
              data-onboarding-video="welcome"
              locked
              onEnded={() => setWelcomeEnded(true)}
            />
          </div>
          {welcomeEnded ? null : (
            <p className={styles.muted}>O continuar libera no fim do vídeo.</p>
          )}
          <div className={styles.formActions}>
            <Button disabled={!welcomeEnded} onClick={() => acknowledgeVideoAndContinue()}>
              Continuar
            </Button>
          </div>
        </AccordionSection>

        <AccordionSection
          index={2}
          title="Seus dados"
          hint="Telefone e endereço completo."
          unlocked={isUnlocked('profile')}
          active={step === 'profile'}
          done={profileReady}
        >
          {profile.data ? (
            <form className={styles.form} onSubmit={(event) => void saveContact(event)}>
              <div className={styles.formWide}>
                <Field label="Nome" name="name" value={profileName} readOnly disabled />
              </div>
              <Field label="E-mail" name="email" value={profile.data.email} readOnly disabled />
              <Field
                label="Telefone"
                name="phone"
                required
                inputMode="numeric"
                autoComplete="tel-national"
                value={phone}
                onChange={(event) => setPhone(formatPhone(event.target.value))}
                hint="Com DDD."
              />
              <AddressFields value={address} onChange={setAddress} />
              <div className={styles.formActions}>
                <Button
                  type="submit"
                  disabled={
                    saveProfile.busy ||
                    !profileName ||
                    digitsOnly(phone).length < 10 ||
                    !addressReady(address)
                  }
                >
                  Salvar e continuar
                </Button>
              </div>
            </form>
          ) : (
            <Loading />
          )}
        </AccordionSection>

        <AccordionSection
          index={3}
          title="Diagnóstico"
          hint="Você no comando do próximo passo. Quatro respostas simples."
          unlocked={isUnlocked('diagnosis')}
          active={step === 'diagnosis'}
          done={hasDiagnostico}
        >
          <JornadaDiagnosticoWizard
            initial={readJornadaDiagnostico()}
            kicker="Diagnóstico"
            title="Você no comando do próximo passo"
            hint="Quatro respostas simples. Com isso a Jornada Raio-X se organiza na ordem certa pra você."
            submitLabel="Salvar e continuar"
            onComplete={() => {
              setHasDiagnostico(true)
              setStep('instructions')
            }}
          />
        </AccordionSection>

        <AccordionSection
          index={4}
          title="Instruções iniciais"
          hint="Panorama rápido do Conora."
          unlocked={isUnlocked('instructions')}
          active={step === 'instructions'}
          done={instructionsSeen}
        >
          <div className={styles.closeRitual}>
            <YoutubeEmbed
              video={ONBOARDING_INSTRUCTIONS_VIDEO_ID}
              title="Instruções iniciais"
              data-onboarding-video="instructions"
              locked
              onEnded={() => setInstructionsEnded(true)}
            />
          </div>
          {instructionsEnded ? null : (
            <p className={styles.muted}>O continuar libera no fim do vídeo.</p>
          )}
          <div className={styles.formActions}>
            <Button disabled={!instructionsEnded || complete.busy} onClick={() => finishFromInstructions()}>
              {isMobileDevice() ? 'Continuar' : 'Concluir e entrar'}
            </Button>
          </div>
        </AccordionSection>

        {isMobileDevice() ? (
        <AccordionSection
          index={5}
          title="Avisos no celular"
          hint="Lembrete, resumo e avisos — no máximo dois por dia."
          unlocked={isUnlocked('notifications')}
          active={step === 'notifications'}
          done={false}
        >
          <PushPermissionPanel
            submitLabel="Concluir e entrar"
            onDone={() => void finish({ instructionsDone: true })}
            onSkip={() => void finish({ instructionsDone: true })}
          />
        </AccordionSection>
        ) : null}
      </div>
    </div>
  )
}
