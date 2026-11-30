import { type ReactNode } from 'react'
import { whatsappApi } from '../../api/finance'
import { Button } from '../../components/ui/Button'
import { ErrorText, Loading } from '../../components/ui/Feedback'
import { useAction } from '../../hooks/useAction'
import { useLoad } from '../../hooks/useLoad'
import { confirmDestructive } from '../../lib/confirm'
import { conoraWhatsAppHref, isMobileBrowser, leavesPageForWhatsApp } from '../../lib/whatsappLink'
import { isNativeApp } from '../../lib/platform'
import styles from '../page.module.css'

async function openConoraWhatsApp() {
  const issued = await whatsappApi.pairingCode()
  const native = isNativeApp()
  const href = conoraWhatsAppHref(issued.text, native)
  if (leavesPageForWhatsApp(native, isMobileBrowser())) {
    window.location.assign(href)
    return
  }
  const opened = window.open(href, '_blank', 'noopener,noreferrer')
  if (!opened) {
    window.location.assign(href)
  }
}

export function WhatsAppSection({ framed = true }: { framed?: boolean }) {
  const link = useLoad(() => whatsappApi.link(), [])
  const action = useAction()

  async function openWhatsApp() {
    await action.run(() => openConoraWhatsApp())
  }

  async function unlink() {
    if (
      !(await confirmDestructive('Desvincular este número do WhatsApp?', {
        title: 'Desvincular',
        confirmLabel: 'Desvincular',
      }))
    ) {
      return
    }
    if (await action.run(() => whatsappApi.unlink())) {
      link.reload()
    }
  }

  const body: ReactNode = (
    <>
      <ErrorText message={link.error ?? action.error} />
      {link.loading && !link.data ? <Loading /> : null}
      {link.data ? (
        <div className={styles.row}>
          <span className={styles.rowMain}>
            <strong>{link.data.phoneE164}</strong>
            <span className={styles.rowSub}>
              Este número está ligado. Para trocar, envie a mensagem pronta pelo outro celular.
            </span>
          </span>
          <Button variant="ghost" disabled={action.busy} onClick={() => void unlink()}>
            Desvincular
          </Button>
        </div>
      ) : (
        <p className={styles.muted}>
          Toque em Abrir WhatsApp. A mensagem já abre pronta, com um código desta conta. Envie. A gente
          grava o número e o código não serve de novo.
        </p>
      )}
      <div className={styles.actions}>
        <Button type="button" disabled={action.busy} onClick={() => void openWhatsApp()}>
          {link.data ? 'Trocar número' : 'Abrir WhatsApp'}
        </Button>
      </div>
    </>
  )

  if (!framed) return body

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>WhatsApp</h2>
      {body}
    </section>
  )
}
