import { IconRotate, IconX } from './icons'
import { applyUpdate, dismissUpdate, useUpdateReady } from '../pwa/update'

/** پاپ از بالا: نسخهٔ جدید آماده است */
export function UpdatePopup() {
  const ready = useUpdateReady()
  if (!ready) return null
  return (
    <div className="top-popup" role="alert">
      <IconRotate size={22} aria-hidden />
      <span>نسخهٔ جدید «حرم عشق» آماده است.</span>
      <button type="button" className="btn" onClick={applyUpdate}>به‌روزرسانی</button>
      <button type="button" className="top-popup__x" onClick={dismissUpdate} aria-label="بعداً"><IconX size={18} aria-hidden /></button>
    </div>
  )
}
