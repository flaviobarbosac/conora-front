import { describe, expect, it } from 'vitest'
import { isPickCancelled, PHOTO_OPEN_FAILED, pickFailureMessage } from './receiptPick'

describe('receipt capture failures', () => {
  it('closing the camera or the picker is not a failure', () => {
    expect(isPickCancelled(new Error('User cancelled photos app'))).toBe(true)
    expect(isPickCancelled(new Error('Nenhum arquivo selecionado.'))).toBe(true)
    expect(isPickCancelled(new Error('Nenhuma imagem selecionada.'))).toBe(true)
    expect(pickFailureMessage(new Error('User cancelled photos app'))).toBeNull()
  })

  it('a photo that failed to open is told to the person', () => {
    expect(pickFailureMessage(new Error('Não foi possível ler o arquivo. Tente de novo.'))).toBe(
      'Não foi possível ler o arquivo. Tente de novo.',
    )
    expect(pickFailureMessage(new DOMException('quota', 'QuotaExceededError'))).toBe('quota')
    expect(pickFailureMessage(undefined)).toBe(PHOTO_OPEN_FAILED)
  })
})
