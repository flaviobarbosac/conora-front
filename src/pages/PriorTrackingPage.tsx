import { useNavigate } from 'react-router-dom'
import { pushApi } from '../api/finance'
import { PageHeader } from '../components/PageHeader'
import { Button } from '../components/ui/Button'
import { ErrorText } from '../components/ui/Feedback'
import { useAction } from '../hooks/useAction'
import pageStyles from './pageStyles'

/** Journey tip: how the person tracked money before Conora. */
export function PriorTrackingPage() {
  const navigate = useNavigate()
  const save = useAction()

  async function choose(answer: 'spreadsheet' | 'other_app' | 'none') {
    if (!(await save.run(() => pushApi.setPriorTracking(answer)))) {
      return
    }
    if (answer === 'none') {
      navigate('/', { replace: true })
      return
    }
    navigate('/categorias?revisar=1', { replace: true })
  }

  return (
    <div className={pageStyles.page}>
      <PageHeader title="Como você controlava?" />
      <p className={pageStyles.muted}>
        Me conta que eu ajusto suas categorias. Nada de julgar — só pra o Conora falar a sua língua.
      </p>
      <ErrorText message={save.error} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
        <Button disabled={save.busy} onClick={() => void choose('spreadsheet')}>
          Usava planilha
        </Button>
        <Button disabled={save.busy} onClick={() => void choose('other_app')}>
          Usava outro app
        </Button>
        <Button variant="ghost" disabled={save.busy} onClick={() => void choose('none')}>
          Não controlava
        </Button>
      </div>
    </div>
  )
}
