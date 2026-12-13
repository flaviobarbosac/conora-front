import { useState } from 'react'
import { pushApi } from '../api/finance'
import { ensurePushRegistration } from '../lib/pushNotifications'
import { Button } from './ui/Button'
import { ErrorText } from './ui/Feedback'

type Props = {
  onDone: () => void
  submitLabel?: string
}

/** Explains what the person will receive, then asks for OS permission. */
export function PushPermissionPanel({ onDone, submitLabel = 'Continuar' }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function finish(requestPermission: boolean) {
    setBusy(true)
    setError(null)
    try {
      await pushApi.markPermissionExplained()
      if (requestPermission) {
        await ensurePushRegistration()
      }
      onDone()
    } catch {
      setError('Não deu para gravar. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <p>
        O Conora pode te chamar no celular, como um amigo: lembrete pra lançar o dia, resumo da semana, dicas
        do método e avisos de conta. No máximo duas por dia, e você desliga o que quiser em Configurações.
      </p>
      <ErrorText message={error} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
        <Button disabled={busy} onClick={() => void finish(true)}>
          {submitLabel}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => void finish(false)}>
          Agora não
        </Button>
      </div>
    </div>
  )
}
