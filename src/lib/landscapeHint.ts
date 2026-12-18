export type LandscapeHintScreen = 'raio-x' | 'orcamento'

function key(screen: LandscapeHintScreen): string {
  return `conora.landscapeHintDismissed.${screen}`
}

export function isLandscapeHintDismissed(screen: LandscapeHintScreen): boolean {
  try {
    return localStorage.getItem(key(screen)) === '1'
  } catch {
    return false
  }
}

export function dismissLandscapeHint(screen: LandscapeHintScreen): void {
  try {
    localStorage.setItem(key(screen), '1')
  } catch {
    /* private mode: the choice lasts for this page only */
  }
}
