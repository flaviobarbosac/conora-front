export const NOTHING_PICKED = 'Nenhum arquivo selecionado.'

/** True when the person closed the camera or the picker. Anything else is a real failure and must be shown. */
export function isPickCancelled(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return message === NOTHING_PICKED || /cancel|nenhuma imagem selecionada|no image picked/i.test(message)
}

export const PHOTO_OPEN_FAILED = 'Não consegui abrir esta foto. Tente de novo ou escolha outra.'

/** Message for a failed capture, or null when the person just gave up. */
export function pickFailureMessage(error: unknown): string | null {
  if (isPickCancelled(error)) return null
  return error instanceof Error && error.message ? error.message : PHOTO_OPEN_FAILED
}
