import { useEffect, useState } from 'react'
import { familyApi } from '../api/finance'
import { isNativeApp } from '../lib/platform'
import { PushPermissionPanel } from './PushPermissionPanel'
import styles from './PushPermissionCatchUp.module.css'

/** Once for people who already finished onboarding and never saw the explainer. */
export function PushPermissionCatchUp() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!isNativeApp()) return
    let cancelled = false
    void familyApi.profile().then((profile) => {
      if (cancelled) return
      if (profile.onboardingCompleted && profile.pushPermissionExplained !== true) {
        setOpen(true)
      }
    }).catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  if (!open) return null

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="Avisos no celular">
      <div className={styles.card}>
        <h2 className={styles.title}>Avisos no celular</h2>
        <PushPermissionPanel submitLabel="Entendi" onDone={() => setOpen(false)} />
      </div>
    </div>
  )
}
