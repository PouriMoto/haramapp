import { IconDownload, IconX } from './icons'
import { dismissInstall, runInstall, useInstallMode } from '../pwa/install'
import { useUpdateReady } from '../pwa/update'

/**
 * پاپ‌آپ نصب از بالای صفحه (مثل نوار اعلان). از همان بازدید اول؛ «بعداً» طبق زمان‌بندی install.ts پنهانش می‌کند.
 * هم‌زمان با پاپ «به‌روزرسانی» نمایش داده نمی‌شود (در بالای صفحه فقط یک پاپ در لحظه).
 */
export function InstallPrompt() {
  const mode = useInstallMode()
  const updating = useUpdateReady()
  if (!mode || updating) return null
  return (
    <div className="top-popup top-popup--install" role="region" aria-label="نصب برنامه">
      <IconDownload size={24} aria-hidden />
      <span className="top-popup__txt">
        <strong>نصب «حرم عشق» روی گوشی</strong>
        <small>{mode === 'ios' ? 'در Safari دکمهٔ اشتراک‌گذاری را بزنید و «Add to Home Screen» را انتخاب کنید.' : 'مثل یک برنامه، سریع‌تر و حتی با اینترنت ضعیف باز می‌شود.'}</small>
      </span>
      {mode === 'native' && <button type="button" className="btn" onClick={() => void runInstall()}>نصب</button>}
      <button type="button" className="top-popup__x" onClick={dismissInstall} aria-label="بعداً"><IconX size={18} aria-hidden /></button>
    </div>
  )
}
