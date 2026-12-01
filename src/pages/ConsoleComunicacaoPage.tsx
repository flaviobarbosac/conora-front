import { useEffect, useState } from 'react'
import { consoleApi, type ConsoleEmailKind } from '../api/finance'
import { Button } from '../components/ui/Button'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { Select } from '../components/ui/Select'
import { useLoad } from '../hooks/useLoad'
import layout from './pageStyles'
import styles from './ConsoleComunicacaoPage.module.css'

/** Console: pick any outbound e-mail and see the message the person receives. */
export function ConsoleComunicacaoPage() {
  const list = useLoad(() => consoleApi.emails(), [])
  const emails = list.data ?? []
  const [key, setKey] = useState('')
  const [subject, setSubject] = useState('')
  const [html, setHtml] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!key && emails.length > 0) setKey(emails[0].key)
  }, [emails, key])

  async function preview() {
    if (!key) return
    setBusy(true)
    setError(null)
    try {
      const result = await consoleApi.emailPreview(key)
      setSubject(result.subject)
      setHtml(result.html)
    } catch {
      setError('Não foi possível abrir a prévia.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`${layout.page} ${styles.page}`}>
      <header className={layout.header}>
        <div>
          <h1>Comunicação</h1>
          <p className={layout.muted}>
            Quem entra recebe um e-mail por dia. Quem já está no Conora recebe os seis de uso, um atrás do outro.
            Só sai para quem autorizou e-mail.
          </p>
        </div>
      </header>

      <ErrorText message={list.error} />
      {list.loading && !list.data ? <Loading /> : null}

      {emails.length > 0 ? (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault()
            void preview()
          }}
        >
          <Select
            label="E-mail"
            name="email"
            value={key}
            onChange={(event) => {
              setKey(event.target.value)
              setHtml(null)
            }}
          >
            {emails.map((item: ConsoleEmailKind) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </Select>
          <Button type="submit" disabled={!key || busy}>
            {busy ? 'Abrindo…' : 'Ver prévia'}
          </Button>
        </form>
      ) : null}

      <ErrorText message={error} />

      {html ? (
        <section className={styles.preview}>
          <p className={styles.subject}>{subject}</p>
          <iframe className={styles.frame} title="Prévia do e-mail" sandbox="" srcDoc={html} />
        </section>
      ) : null}
    </div>
  )
}
