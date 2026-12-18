import { useEffect, useState } from 'react'
import { dismissLandscapeHint, isLandscapeHintDismissed, type LandscapeHintScreen } from '../lib/landscapeHint'
import { Icon } from './ui/Icon'
import styles from './LandscapeHint.module.css'

const PORTRAIT_PHONE = '(orientation: portrait) and (max-width: 900px)'

/** One-time tip: wide tables are easier with the phone on its side. Each screen remembers its own close. */
export function LandscapeHint({ screen }: { screen: LandscapeHintScreen }) {
  const [dismissed, setDismissed] = useState(() => isLandscapeHintDismissed(screen))
  const [portraitPhone, setPortraitPhone] = useState(false)

  useEffect(() => {
    const query = window.matchMedia(PORTRAIT_PHONE)
    const apply = () => setPortraitPhone(query.matches)
    apply()
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [])

  if (dismissed || !portraitPhone) {
    return null
  }

  return (
    <div className={styles.hint} role="status">
      <Icon name="phone" size={20} className={styles.phone} />
      <p>Para ver os dados, vire o celular de lado.</p>
      <button
        type="button"
        className={styles.close}
        onClick={() => {
          dismissLandscapeHint(screen)
          setDismissed(true)
        }}
      >
        Fechar
      </button>
    </div>
  )
}
