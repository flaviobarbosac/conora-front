import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { suggestEmailFix } from '../auth/emailTypo'
import { formatCpfInput } from '../auth/loginIdentifier'
import { digitsOnly } from '../lib/onboardingFlow'
import { useAuth } from '../auth/AuthProvider'
import { appleSignInAvailable, requestAppleIdentityToken } from '../auth/apple'
import { requestGoogleIdToken } from '../auth/google'
import { AppleMark } from '../components/AppleMark'
import { GoogleMark } from '../components/GoogleMark'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import { PasswordField } from '../components/ui/PasswordField'
import { AuthLayout } from '../layouts/AuthLayout'
import { ApiError, authApi, type AuthResponse } from '../api/client'
import { logCompleteRegistration } from '../lib/metaEvents'
import { confirmInfo } from '../lib/confirm'
import styles from './auth.module.css'

function safeReturnTo(raw: string | null): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) {
    return raw
  }
  return '/'
}

function isDuplicateCpfMessage(message: string): boolean {
  return /cpf/i.test(message)
}

function isAlreadyRegisteredMessage(message: string): boolean {
  return /já existe|já tem uma conta|email duplicado|já cadastrado|conta conora com este|conta existente/i.test(
    message,
  )
}

function isValidationSent(message: string): boolean {
  return /enviamos um e-mail de validação|enviamos uma mensagem no whatsapp/i.test(message)
}

function emailInValidationMessage(message: string): string | null {
  const match = /para\s+(\S+@\S+?)\.\s/i.exec(message)
  return match?.[1]?.includes('@') ? match[1] : null
}

function formatPhone(value: string): string {
  const d = digitsOnly(value).slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export function RegisterPage() {
  const { session, register, registerGoogle, registerApple, acceptSession } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const afterRegister = safeReturnTo(searchParams.get('returnTo'))
  const invitedEmail = (searchParams.get('email') ?? '').trim()
  const emailLocked = invitedEmail.includes('@')
  const missingAccount = searchParams.get('aviso') === 'conta-inexistente'
  const loginTo = afterRegister === '/' ? '/login' : `/login?returnTo=${encodeURIComponent(afterRegister)}`
  const showApple = appleSignInAvailable()
  const [name, setName] = useState('')
  const [email, setEmail] = useState(invitedEmail)
  const [whatsapp, setWhatsapp] = useState('')
  const [channel, setChannel] = useState<'email' | 'whatsapp'>('email')
  const [cpf, setCpf] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [mailboxFull, setMailboxFull] = useState(false)
  const [pendingDeliveryEmail, setPendingDeliveryEmail] = useState<string | null>(null)
  const [googleMessage, setGoogleMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [awaitingCode, setAwaitingCode] = useState(false)
  const [digits, setDigits] = useState<string[]>(() => Array(6).fill(''))
  const codeBoxes = useRef<Array<HTMLInputElement | null>>([])
  const confirmingCode = useRef(false)
  const emailSuggestion = emailLocked ? null : suggestEmailFix(email)

  useEffect(() => {
    if (!pendingDeliveryEmail) return
    let stopped = false
    let attempts = 0

    const tick = async () => {
      if (stopped) return
      attempts += 1
      try {
        const status = await authApi.signupDelivery(pendingDeliveryEmail)
        if (stopped) return
        if (status.code === 'mailbox-full') {
          setMailboxFull(true)
          setChannel('email')
          setError(
            status.message ??
              'Não foi possível enviar o e-mail porque a caixa postal está cheia ou com problema.',
          )
          setPendingDeliveryEmail(null)
          return
        }
      } catch {
        // The next tick tries again. A late bounce can take a few seconds.
      }
      if (attempts >= 12) setPendingDeliveryEmail(null)
    }

    void tick()
    const timer = window.setInterval(() => void tick(), 8000)
    return () => {
      stopped = true
      window.clearInterval(timer)
    }
  }, [pendingDeliveryEmail])

  if (session) {
    // A new account always still has to onboard. Going straight there avoids the blank
    // frame on "/" while the app checks the profile.
    const next = afterRegister === '/' ? '/onboarding' : afterRegister
    return <Navigate to={next} replace />
  }

  function goRecover() {
    const usuario = cpf.trim() || email.trim()
    const to = usuario ? `/recuperar-senha?usuario=${encodeURIComponent(usuario)}` : '/recuperar-senha'
    navigate(to)
  }

  async function goLoginBecauseExists(message: string, usuario?: string) {
    const base =
      loginTo.includes('?')
        ? `${loginTo}&aviso=conta-existe`
        : `${loginTo}?aviso=conta-existe`
    const withUser = usuario?.trim()
      ? `${base}&usuario=${encodeURIComponent(usuario.trim())}`
      : base
    await confirmInfo(message, { title: 'Conta existente' })
    navigate(withUser, { replace: true })
  }

  function isMailboxFullError(caught: unknown): boolean {
    return caught instanceof ApiError && caught.code === 'mailbox-full'
  }

  async function sendByWhatsApp() {
    setChannel('whatsapp')
    setPendingDeliveryEmail(null)
    setError(null)
    if (digitsOnly(whatsapp).length < 10) {
      setError('Informe o WhatsApp com DDD.')
      return
    }

    setBusy(true)
    try {
      await register(name, email, cpf, password, digitsOnly(whatsapp), 'whatsapp')
      setMailboxFull(false)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Não foi possível criar o acesso.'
      await handleRegisterError(message, email, caught)
    } finally {
      setBusy(false)
    }
  }

  async function handleRegisterError(message: string, usuario?: string, caught?: unknown) {
    if (isMailboxFullError(caught)) {
      setMailboxFull(true)
      setChannel('email')
      setError(message)
      return
    }
    if (isValidationSent(message)) {
      const byWhatsApp = /whatsapp/i.test(message)
      if (byWhatsApp) {
        setAwaitingCode(true)
        setDigits(Array(6).fill(''))
        setError(null)
        return
      }
      const watched = emailInValidationMessage(message) ?? email.trim()
      if (watched.includes('@')) setPendingDeliveryEmail(watched)
      await confirmInfo(message, { title: 'Verifique seu e-mail' })
      return
    }
    if (isDuplicateCpfMessage(message)) {
      setError(message)
      return
    }
    if (isAlreadyRegisteredMessage(message)) {
      await goLoginBecauseExists(message, usuario)
      return
    }
    setError(message)
  }

  async function confirmCode(typed: string) {
    if (typed.length !== 6 || confirmingCode.current) return
    confirmingCode.current = true
    setBusy(true)
    setError(null)
    try {
      const auth: AuthResponse = await authApi.verifyEmail(typed)
      logCompleteRegistration(auth.userId)
      acceptSession(auth)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Código inválido. Tente de novo.')
    } finally {
      confirmingCode.current = false
      setBusy(false)
    }
  }

  function onCodeBoxChange(index: number, raw: string) {
    const incoming = digitsOnly(raw)
    if (!incoming) {
      setDigits((current) => current.map((digit, i) => (i === index ? '' : digit)))
      return
    }
    const next = [...digits]
    incoming
      .slice(0, 6 - index)
      .split('')
      .forEach((char, offset) => {
        next[index + offset] = char
      })
    setDigits(next)
    const focusAt = Math.min(index + incoming.length, 5)
    codeBoxes.current[focusAt]?.focus()
    if (next.every((digit) => digit.length === 1)) void confirmCode(next.join(''))
  }

  function onCodeBoxKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Backspace' || digits[index] || index === 0) return
    event.preventDefault()
    const next = [...digits]
    next[index - 1] = ''
    setDigits(next)
    codeBoxes.current[index - 1]?.focus()
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setMailboxFull(false)
    setPendingDeliveryEmail(null)
    if (password.length < 8) {
      setError('Senha deve ter no mínimo 8 caracteres.')
      return
    }
    if (password !== confirmPassword) {
      setError('As senhas não conferem.')
      return
    }
    if (channel === 'whatsapp' && digitsOnly(whatsapp).length < 10) {
      setError('Informe o WhatsApp com DDD.')
      return
    }

    setBusy(true)
    try {
      await register(name, email, cpf, password, channel === 'whatsapp' ? digitsOnly(whatsapp) : '', channel)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Não foi possível criar o acesso.'
      await handleRegisterError(message, email, caught)
    } finally {
      setBusy(false)
    }
  }

  async function onGoogle() {
    setBusy(true)
    setError(null)
    setGoogleMessage(null)
    try {
      await registerGoogle(await requestGoogleIdToken())
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Não foi possível criar com Google.'
      if (/escolha outra conta/i.test(message)) {
        setGoogleMessage(message)
        return
      }
      await handleRegisterError(message)
    } finally {
      setBusy(false)
    }
  }

  async function onApple() {
    setBusy(true)
    setError(null)
    try {
      const apple = await requestAppleIdentityToken()
      await registerApple(apple.identityToken, apple.name, apple.email)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Não foi possível criar com Apple.'
      await handleRegisterError(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title={awaitingCode ? 'Código do WhatsApp' : 'Criar conta'}
      subtitle={
        awaitingCode
          ? 'Digite o código de 6 dígitos que chegou no WhatsApp. Ele vale 7 dias.'
          : emailLocked
            ? `Convite para ${invitedEmail}. Complete o cadastro com este e-mail.`
            : 'Crie um acesso novo com e-mail e senha, Google ou Apple. Cada provedor gera uma conta Conora separada.'
      }
      footer={
        <>
          Já tem conta? <Link to={loginTo}>Entrar</Link>
        </>
      }
    >
      {awaitingCode ? (
        <form className={styles.form} onSubmit={(event) => event.preventDefault()}>
          <p className={styles.notice} role="status">
            Digite o código de 6 dígitos que chegou no WhatsApp.
          </p>
          <div className={styles.codeBoxes} role="group" aria-label="Código">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(element) => {
                  codeBoxes.current[index] = element
                }}
                className={styles.codeBox}
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                aria-label={`Dígito ${index + 1}`}
                maxLength={index === 0 ? 6 : 1}
                value={digit}
                onChange={(event) => onCodeBoxChange(index, event.target.value)}
                onKeyDown={(event) => onCodeBoxKeyDown(index, event)}
              />
            ))}
          </div>
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
        </form>
      ) : null}
      {!awaitingCode ? (
      <form className={styles.form} onSubmit={(event) => void onSubmit(event)}>
        {missingAccount ? (
          <p className={styles.notice} role="status">
            Não encontramos esse acesso. Crie a conta aqui e depois entre.
          </p>
        ) : null}
        <div className={styles.actions}>
          <Button type="button" variant="secondary" className={styles.google} disabled={busy} onClick={() => void onGoogle()}>
            <GoogleMark />
            Criar com Google
          </Button>
          {googleMessage ? (
            <p className={styles.error} role="alert">
              {googleMessage}
            </p>
          ) : null}
          {showApple ? (
            <Button type="button" variant="secondary" className={styles.google} disabled={busy} onClick={() => void onApple()}>
              <AppleMark />
              Criar com Apple
            </Button>
          ) : null}
          <div className={styles.divider} aria-hidden="true">
            <span>ou com e-mail</span>
          </div>
        </div>
        <Field label="Nome" name="name" required value={name} onChange={(event) => setName(event.target.value)} />
        <Field
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          required
          readOnly={emailLocked}
          disabled={emailLocked}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        {emailSuggestion ? (
          <p className={styles.notice} role="status">
            Você quis dizer{' '}
            <button type="button" className={styles.linkBtn} onClick={() => setEmail(emailSuggestion)}>
              {emailSuggestion}
            </button>
            ?
          </p>
        ) : null}
        <Field
          label="CPF"
          name="cpf"
          inputMode="numeric"
          autoComplete="off"
          required
          value={cpf}
          onChange={(event) => setCpf(formatCpfInput(event.target.value))}
        />
        <PasswordField
          label="Senha"
          name="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          hint="Mínimo de 8 caracteres."
        />
        <PasswordField
          label="Confirmar senha"
          name="confirmPassword"
          autoComplete="new-password"
          required
          minLength={8}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          hint="Digite a mesma senha de novo."
        />
        <fieldset className={styles.channel}>
          <legend>Onde enviar a validação</legend>
          <label className={styles.hint}>
            <input
              type="radio"
              name="channel"
              value="email"
              checked={channel === 'email'}
              onChange={() => setChannel('email')}
            />
            E-mail
          </label>
          <label className={mailboxFull ? `${styles.hint} ${styles.channelAlert}` : styles.hint}>
            <input
              type="radio"
              name="channel"
              value="whatsapp"
              checked={channel === 'whatsapp'}
              onChange={() => setChannel('whatsapp')}
            />
            WhatsApp
          </label>
        </fieldset>
        {mailboxFull ? (
          <div className={styles.notice} role="status">
            <p>A confirmação pode ir pelo WhatsApp.</p>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => void sendByWhatsApp()}>
              Enviar pelo WhatsApp
            </Button>
          </div>
        ) : null}
        {channel === 'whatsapp' ? (
          <Field
            label="WhatsApp"
            name="whatsapp"
            inputMode="numeric"
            autoComplete="tel"
            required
            value={whatsapp}
            onChange={(event) => setWhatsapp(formatPhone(event.target.value))}
            hint="Com DDD. A validação chega nesse número."
          />
        ) : null}
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        <div className={styles.actions}>
          <Button type="submit" disabled={busy} aria-busy={busy}>
            {busy ? 'Criando…' : 'Criar conta'}
          </Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={goRecover}>
            Recuperar senha
          </Button>
        </div>
      </form>
      ) : null}
    </AuthLayout>
  )
}
