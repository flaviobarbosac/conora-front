import { shrinkReceiptFile } from '../lib/receiptImage'

export const PENDING_SHARE_KEY = 'conora.pendingShare'

export type PendingShare = {
  fileName: string
  mimeType: string
  dataUrl: string
}

/** Holds the photo when the browser storage refuses it (quota, private mode). Lost on reload, which is fine. */
let memoryShare: PendingShare | null = null

/** Never throws: a photo too large for the browser storage stays in memory for this visit. */
export function setPendingShare(share: PendingShare): void {
  memoryShare = null
  try {
    sessionStorage.setItem(PENDING_SHARE_KEY, JSON.stringify(share))
  } catch {
    try {
      sessionStorage.removeItem(PENDING_SHARE_KEY)
    } catch {
      // storage unavailable
    }
    memoryShare = share
  }
}

export function peekPendingShare(): PendingShare | null {
  if (memoryShare) {
    return memoryShare
  }
  let raw: string | null = null
  try {
    raw = sessionStorage.getItem(PENDING_SHARE_KEY)
  } catch {
    return null
  }
  if (!raw) {
    return null
  }
  try {
    return JSON.parse(raw) as PendingShare
  } catch {
    return null
  }
}

export function takePendingShare(): PendingShare | null {
  const share = peekPendingShare()
  memoryShare = null
  try {
    sessionStorage.removeItem(PENDING_SHARE_KEY)
  } catch {
    // storage unavailable
  }
  return share
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo. Tente de novo.'))
    reader.readAsDataURL(file)
  })
}

/** Reads a picked or shared file. Photos are reduced first so they fit the storage and upload fast. */
export async function fileToPendingShare(file: File): Promise<PendingShare> {
  const light = await shrinkReceiptFile(file)
  const dataUrl = await readAsDataUrl(light)
  return { fileName: light.name || 'recibo.jpg', mimeType: light.type || 'image/jpeg', dataUrl }
}

/** Reduces a photo that arrived already as a data URL (camera plugin, iOS share). */
export async function lightenPendingShare(share: PendingShare): Promise<PendingShare> {
  try {
    const blob = await (await fetch(share.dataUrl)).blob()
    const typed = blob.type ? blob : new Blob([blob], { type: share.mimeType || 'image/jpeg' })
    return await fileToPendingShare(new File([typed], share.fileName || 'recibo.jpg', { type: typed.type }))
  } catch {
    return share
  }
}
