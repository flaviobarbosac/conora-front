import { useEffect, useState } from 'react'
import {
  COMPANION_PREFS_CHANGED,
  getListenMode,
  isCompanionMuted,
  type CompanionListenMode,
} from '../lib/companionPrefs'

/** Live per-device companion controls (listen mode and mute). */
export function useCompanionPrefs(): { listenMode: CompanionListenMode; muted: boolean } {
  const [listenMode, setMode] = useState<CompanionListenMode>(getListenMode)
  const [muted, setMuted] = useState(isCompanionMuted)

  useEffect(() => {
    const refresh = () => {
      setMode(getListenMode())
      setMuted(isCompanionMuted())
    }
    window.addEventListener(COMPANION_PREFS_CHANGED, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(COMPANION_PREFS_CHANGED, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  return { listenMode, muted }
}
