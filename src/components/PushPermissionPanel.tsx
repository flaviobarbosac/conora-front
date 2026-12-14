import { useState } from 'react'
import { pushApi } from '../api/finance'
import { ensurePushRegistration } from '../lib/pushNotifications'
import { Button } from './ui/Button'
import { ErrorText } from './ui/Feedback'

type Props = {
  onDone: () => void
  /** Leaves the step without calling the API that records the choice. */
  onSkip?: () => void
  submitLabel?: string
}

/** Explains what the person will receive, then asks for OS permission. */
export function PushPermissionPanel({ onDone, onSkip, submitLabel = 'Continuar' }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function finish(requestPermission: boolean) {
    setBusy(true)
    setError(null)
    try {
      // Persist the explainer first, close the UI, then register in the background.
      // Waiting on OS/FCM here used to leave the panel stuck after the person tapped Allow.
      await pushApi.markPermissionExplained()
      onDone()
      if (requestPermission) {
        void ensurePushRegistration()
      }
    } catch {
      setError('Não deu para gravar. Tente de novo.')
      setBusy(false)
    }
  }

  return (
    <div>
      <p>
        Você pode receber no celular: lembrete pra lançar o dia, resumo da semana, dicas do método e avisos
        de conta. No máximo dois por dia. Desliga o que quiser em Configurações.
      </p>
      <ErrorText message={error} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
        <Button disabled={busy} onClick={() => void finish(true)}>
          {submitLabel}
        </Button>
        {onSkip ? (
          <Button variant="ghost" disabled={busy} onClick={onSkip}>
            Pular
          </Button>
        ) : (
          <Button variant="ghost" disabled={busy} onClick={() => void finish(false)}>
            Agora não
          </Button>
        )}
      </div>
    </div>
  )
}
