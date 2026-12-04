import { fileFromPending } from '../camera/scanReceipt'
import { receiptsApi, type ReceiptChannel, type ReceiptIntake, type ReceiptPurpose } from '../api/finance'
import type { PendingShare } from '../share/pendingShare'
import { confirmDestructive, confirmInfo } from './confirm'
import { NOTHING_PICKED, pickFailureMessage } from './receiptPick'
import { resetMobileViewport } from './resetMobileViewport'

export { isPickCancelled, PHOTO_OPEN_FAILED, pickFailureMessage } from './receiptPick'

export const PHOTO_MANUAL_QUESTION =
  'Não consegui ler tudo nesta foto. Quer preencher o que faltou?'

export const PHOTO_CLEARER =
  'Sem problema. Manda uma foto mais nítida, com o nome de quem recebeu, a data e o valor bem visíveis. Aí eu lanço pra você.'

/** Asks only when supplier, date or amount is missing. Account and category stay on the form. */
export async function askIncompletePhoto(intake: ReceiptIntake): Promise<'ok' | 'fill' | 'clearer'> {
  if ((intake.missingRequired?.length ?? 0) === 0) return 'ok'
  const fill = await confirmDestructive(PHOTO_MANUAL_QUESTION, {
    title: 'Foto incompleta',
    confirmLabel: 'Preencher agora',
    cancelLabel: 'Enviar outra foto',
    danger: false,
  })
  if (fill) return 'fill'
  await confirmInfo(PHOTO_CLEARER, { title: 'Foto mais nítida' })
  return 'clearer'
}

export function isReceiptReadyToPersist(intake: ReceiptIntake): boolean {
  return (
    intake.status === 'Ready' &&
    (intake.missingRequired?.length ?? 0) === 0 &&
    Boolean(intake.proposedCategoryId || intake.proposedCategoryCode)
  )
}

const PENDING_INTAKE_KEY = 'conora.pendingReceiptIntakeId'
const REROUTE_HINT_KEY = 'conora.receiptRerouteHint'

export type ReceiptRerouteHint = 'to-budget' | 'to-expense'

export function setPendingIntakeId(id: string): void {
  sessionStorage.setItem(PENDING_INTAKE_KEY, id)
}

export function peekPendingIntakeId(): string | null {
  return sessionStorage.getItem(PENDING_INTAKE_KEY)
}

export function takePendingIntakeId(): string | null {
  const id = peekPendingIntakeId()
  sessionStorage.removeItem(PENDING_INTAKE_KEY)
  return id
}

export function setReceiptRerouteHint(hint: ReceiptRerouteHint): void {
  sessionStorage.setItem(REROUTE_HINT_KEY, hint)
}

export function takeReceiptRerouteHint(): ReceiptRerouteHint | null {
  const raw = sessionStorage.getItem(REROUTE_HINT_KEY)
  sessionStorage.removeItem(REROUTE_HINT_KEY)
  if (raw === 'to-budget' || raw === 'to-expense') return raw
  return null
}

export async function dataUrlToBlob(dataUrl: string, mimeType: string): Promise<Blob> {
  const response = await fetch(dataUrl)
  const blob = await response.blob()
  if (blob.type) {
    return blob
  }
  return new Blob([blob], { type: mimeType || 'image/jpeg' })
}

export async function uploadPendingShare(
  share: PendingShare,
  channel: ReceiptChannel = 'App',
  purpose: ReceiptPurpose = 'Expense',
): Promise<ReceiptIntake> {
  const file = await fileFromPending(share)
  const intake = await receiptsApi.upload(file, share.fileName || 'recibo.jpg', channel, purpose)
  setPendingIntakeId(intake.id)
  return intake
}

/** For screens without an error line: tells the person the photo did not open, unless they just gave up. */
export function showPickFailure(error: unknown): void {
  const message = pickFailureMessage(error)
  if (message) void confirmInfo(message, { title: 'Foto não enviada' })
}

/** File picker for JPEG/PNG/WebP/HEIC/PDF (cupom or boleto). */
export function pickReceiptMedia(): Promise<File> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,application/pdf,.pdf'
    input.onchange = () => {
      resetMobileViewport()
      const file = input.files?.[0]
      if (!file) {
        reject(new Error(NOTHING_PICKED))
        return
      }
      resolve(file)
    }
    input.addEventListener(
      'cancel',
      () => {
        resetMobileViewport()
        reject(new Error(NOTHING_PICKED))
      },
      { once: true },
    )
    input.click()
  })
}

export async function pollReceipt(
  id: string,
  options?: { maxAttempts?: number; intervalMs?: number },
): Promise<ReceiptIntake> {
  const maxAttempts = options?.maxAttempts ?? 60
  const intervalMs = options?.intervalMs ?? 1000
  let latest = await receiptsApi.get(id)
  for (let i = 0; i < maxAttempts && latest.status === 'Processing'; i++) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs))
    latest = await receiptsApi.get(id)
  }
  return latest
}

/** Keeps polling while OCR is still running; offers another wait instead of treating as incomplete. */
export async function pollReceiptSettled(id: string): Promise<ReceiptIntake> {
  for (;;) {
    const latest = await pollReceipt(id)
    if (latest.status !== 'Processing') return latest
    const retry = await confirmDestructive('Ainda estou lendo a foto.', {
      title: 'Lendo a foto',
      confirmLabel: 'Continuar aguardando',
      cancelLabel: 'Cancelar',
      danger: false,
    })
    if (!retry) return latest
  }
}

/** Brief pause so the reading overlay can show the destination color before navigation. */
export function pauseForDestinationCue(ms = 700): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
