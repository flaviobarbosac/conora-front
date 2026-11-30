export const CONORA_WHATSAPP_E164 = '5527998843407'

export function conoraWhatsAppHref(message: string, native: boolean): string {
  const text = encodeURIComponent(message)
  const phone = CONORA_WHATSAPP_E164
  return native
    ? `whatsapp://send?phone=${phone}&text=${text}`
    : `https://wa.me/${phone}?text=${text}`
}

/** Phone browsers and the installed app must leave the page. A new tab is blocked after the code request. */
export function leavesPageForWhatsApp(native: boolean, mobileBrowser: boolean): boolean {
  return native || mobileBrowser
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') {
    return false
  }
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
}
