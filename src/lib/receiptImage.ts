/** Longest edge kept for reading. The server uses the same limit. */
export const RECEIPT_MAX_EDGE = 3072

const JPEG_QUALITY = 0.88

/** Below this size and edge the photo goes as it is. */
const SMALL_ENOUGH_BYTES = 900 * 1024

/** A long receipt is never reduced below this width, so the print stays legible. Same rule as the server. */
export const RECEIPT_MIN_SHORT_EDGE = 1100

/**
 * Size that fits inside `maxEdge` on the longest side, keeping the shape. Never enlarges.
 * A long, narrow receipt keeps its width instead: the server cuts it into pieces to read.
 */
export function fitWithin(width: number, height: number, maxEdge = RECEIPT_MAX_EDGE): { width: number; height: number } {
  const longest = Math.max(width, height)
  const shortest = Math.min(width, height)
  if (longest <= maxEdge || shortest === 0) {
    return { width, height }
  }
  const scale = Math.min(1, Math.max(maxEdge / longest, RECEIPT_MIN_SHORT_EDGE / shortest))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/** True when the file is a photo the browser may be able to shrink (PDFs go as they are). */
export function isShrinkableImage(mimeType: string): boolean {
  const mime = mimeType.toLowerCase()
  return mime.startsWith('image/') && !mime.includes('svg') && !mime.includes('gif')
}

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void }

async function decode(blob: Blob): Promise<Decoded | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      // Honours the camera orientation tag, so the photo is stored upright.
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() }
    } catch {
      // Falls through to <img>, which decodes formats createImageBitmap refuses on some devices.
    }
  }
  const url = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    }
  } catch {
    URL.revokeObjectURL(url)
    return null
  }
}

/**
 * Makes a phone photo light enough to keep and upload: at most 3072 px on the long edge, JPEG.
 * A photo this device cannot decode (HEIC on Android and desktop Chrome) or a small one is returned untouched;
 * the server reads those as they are.
 */
export async function shrinkReceiptBlob(blob: Blob): Promise<Blob> {
  if (!isShrinkableImage(blob.type || 'image/jpeg')) {
    return blob
  }
  const decoded = await decode(blob)
  if (!decoded || decoded.width === 0 || decoded.height === 0) {
    return blob
  }
  try {
    const target = fitWithin(decoded.width, decoded.height)
    const unchangedSize = target.width === decoded.width && target.height === decoded.height
    const alreadyLight = blob.size <= SMALL_ENOUGH_BYTES && /jpe?g|png|webp/i.test(blob.type)
    if (unchangedSize && alreadyLight) {
      return blob
    }
    const canvas = document.createElement('canvas')
    canvas.width = target.width
    canvas.height = target.height
    const context = canvas.getContext('2d')
    if (!context) {
      return blob
    }
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, target.width, target.height)
    context.drawImage(decoded.source, 0, 0, target.width, target.height)
    const shrunk = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY))
    // Keep the original when re-encoding did not help.
    return shrunk && (shrunk.size < blob.size || !unchangedSize) ? shrunk : blob
  } finally {
    decoded.close()
  }
}

/** Same as {@link shrinkReceiptBlob}, keeping a file name that matches the new format. */
export async function shrinkReceiptFile(file: File): Promise<File> {
  const shrunk = await shrinkReceiptBlob(file)
  if (shrunk === file) {
    return file
  }
  const base = (file.name || 'recibo').replace(/\.[^.]+$/, '')
  return new File([shrunk], `${base}.jpg`, { type: 'image/jpeg' })
}
