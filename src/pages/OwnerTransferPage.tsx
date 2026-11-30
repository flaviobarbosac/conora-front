import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { familyApi } from '../api/finance'
import { PageHeader } from '../components/PageHeader'
import { ErrorText } from '../components/ui/Feedback'
import styles from './pageStyles'

export function OwnerTransferPage() {
  const { token = '' } = useParams()
  const started = useRef(false)
  const [error, setError] = useState<string | null>(token ? null : 'Link inválido.')
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!token || started.current) {
      return
    }
    started.current = true
    void familyApi.acceptOwnerTransfer(token).then(
      () => setDone(true),
      (caught: unknown) =>
        setError(caught instanceof Error ? caught.message : 'Não foi possível copiar o orçamento.'),
    )
  }, [token])

  return (
    <div className={styles.page}>
      <PageHeader title="Convite para cuidar do orçamento" backTo={{ to: '/membros', label: '← Membros' }} />
      <ErrorText message={error} />
      <section className={styles.section}>
        <p>A partir de hoje, você é a responsável pela manutenção do orçamento.</p>
        <p>
          A cópia do orçamento está sendo feita para a sua conta. Você pode fechar esta tela quando quiser.
          {done ? ' A cópia foi concluída.' : ''}
        </p>
        <p>A assinatura continua com quem paga.</p>
      </section>
    </div>
  )
}
