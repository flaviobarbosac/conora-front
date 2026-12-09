import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const STORAGE_KEY = 'conora:feedback-origin'

type StoredOrigin = {
  pathname: string
  search: string
  resumo: string
}

let liveResumo = ''

export function setFeedbackScreenResumo(resumo: string) {
  liveResumo = resumo.trim()
}

export function rememberFeedbackOrigin(pathname: string, search: string) {
  if (pathname.startsWith('/feedbacks')) return
  const payload: StoredOrigin = { pathname, search, resumo: liveResumo }
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    /* private mode */
  }
}

function readStored(): StoredOrigin | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredOrigin
    if (!parsed?.pathname) return null
    return parsed
  } catch {
    return null
  }
}

/** Route and visible screen summary. Hidden from the feedback form. */
export function captureFeedbackOrigin(pathname: string, search: string): { rota: string; contexto: string } {
  let path = pathname
  let qs = search
  let resumo = liveResumo
  if (pathname.startsWith('/feedbacks')) {
    const stored = readStored()
    if (stored) {
      path = stored.pathname
      qs = stored.search
      resumo = stored.resumo
    }
  }
  const rota = `${path}${qs && !path.includes('?') ? qs : ''}`.slice(0, 200)
  return { rota, contexto: resumo.trim().slice(0, 2000) }
}

/** Pages publish the month, filters and values the person is looking at. */
export function useFeedbackScreenResumo(resumo: string) {
  const { pathname, search } = useLocation()
  useEffect(() => {
    setFeedbackScreenResumo(resumo)
    rememberFeedbackOrigin(pathname, search)
    return () => setFeedbackScreenResumo('')
  }, [resumo, pathname, search])
}
