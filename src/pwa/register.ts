import { markUpdateReady } from './update'

/** ثبت service worker فقط در production (در dev کش، توسعه را خراب می‌کند). خطا بی‌صدا نادیده گرفته می‌شود.
 *  نسخهٔ جدید: وقتی نصب شد و نسخهٔ قدیمی هنوز کنترل می‌کند → پاپ «به‌روزرسانی» (update.ts). هر ساعت و هنگام بازگشت به برنامه بررسی می‌شود. */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .then((reg) => {
        const check = () => { reg.update().catch(() => undefined) }
        if (reg.waiting && navigator.serviceWorker.controller) markUpdateReady(reg.waiting)
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing
          nw?.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) markUpdateReady(nw)
          })
        })
        setInterval(check, 60 * 60_000)
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
      })
      .catch(() => undefined)
  })
}
