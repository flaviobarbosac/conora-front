import { journeyApi } from '../api/finance'

let lastPath: string | null = null
let queued: Promise<void> = Promise.resolve()

/** Fire-and-forget navigation breadcrumb for the abandonment console. */
export function trackJourney(path: string, kind: 'Login' | 'Navigate' | 'Register' = 'Navigate') {
  const next = path || '/'
  if (kind === 'Navigate' && next === lastPath) {
    return
  }
  lastPath = next
  queued = queued
    .then(() => journeyApi.track(next, kind).catch(() => undefined))
    .then(() => undefined)
}

/** Video failures recorded on the same journey audit. The row's timestamp is the event time. */
export type VideoIssue = 'stall' | 'yt153' | 'proxy' | 'noplay'

/**
 * Screen stays the real route so the abandonment trail does not gain a fake page.
 * Phase (onboarding step) rides in the action, which the audit already stores.
 */
export function videoIssueTrack(
  screen: string,
  issue: VideoIssue,
  phase?: string,
): { path: string; kind: string } {
  const path = (screen.trim() || '/').split('?')[0].slice(0, 200) || '/'
  const step = phase?.trim() ? `:${phase.trim()}` : ''
  const kind = `Video:${issue}${step}`.slice(0, 40)
  return { path, kind }
}

/** Fire-and-forget. Does not move the navigation breadcrumb. */
export function trackVideoIssue(screen: string, issue: VideoIssue, phase?: string): void {
  const { path, kind } = videoIssueTrack(screen, issue, phase)
  queued = queued
    .then(() => journeyApi.track(path, kind).catch(() => undefined))
    .then(() => undefined)
}
