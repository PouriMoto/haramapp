import { env } from '../config/env'

/** وقتی Web Share در دسترس نیست (دسکتاپ/مرورگر قدیمی) به‌جای «فقط کپی»، برگهٔ اشتراک (واتس‌اپ/تلگرام/پیامک/کپی) باز می‌شود. */
export interface ShareRequest { title: string; text: string; url: string }
let pending: ShareRequest | null = null
const subs = new Set<() => void>()
export const subscribeShare = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb) } }
export const getShareRequest = () => pending
export function requestShareSheet(r: ShareRequest | null) { pending = r; subs.forEach((f) => f()) }

/** آدرس کامل یک صفحهٔ اپ؛ path با «/» شروع می‌شود. */
export function pageUrl(path = '/'): string {
  return location.origin + env.basePath.replace(/\/$/, '') + path
}

/** اشتراک‌گذاری پیوند اپ: پنجرهٔ بومی گوشی؛ اگر نبود برگهٔ اشتراک. path با «/» شروع می‌شود. */
export async function shareLink(title: string, path = '/') {
  const url = pageUrl(path)
  const text = `${title}\n${url}`
  try {
    if (navigator.share) { await navigator.share({ title, text: title, url }); return }
  } catch (e) {
    if ((e as DOMException).name === 'AbortError') return
  }
  requestShareSheet({ title, text, url })
}

/**
 * پنجرهٔ اشتراک‌گذاری بومی سیستم‌عامل را باز می‌کند (انتخاب واتس‌اپ/بله/ایتا/پیامک/… توسط خود گوشی).
 * 'done' = اشتراک انجام یا کاربر بست؛ 'unsupported' = مرورگر Web Share ندارد یا خطا داد → UI باید گزینهٔ جایگزین نشان بدهد.
 * فقط روی HTTPS (و localhost) و فقط پس از کلیک کاربر کار می‌کند.
 */
export async function nativeShare(title: string, text: string): Promise<'done' | 'unsupported'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return 'unsupported'
  try {
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ title, text })) return 'unsupported'
    await navigator.share({ title, text })
    return 'done'
  } catch (e) {
    return (e as DOMException).name === 'AbortError' ? 'done' : 'unsupported'
  }
}
