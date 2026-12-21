import { toastAction } from '../../components/toast'
import { downloadAudio } from '../../lib/download'
import { OfflineError, saveOffline, scheduleRemove, undoRemove, type OfflineTrack } from '../../lib/offline'

/** ذخیره در حافظهٔ خود برنامه؛ اگر میزبان فایل اجازه نداد، پیشنهاد دانلود مستقیم. */
export async function saveToApp(t: OfflineTrack): Promise<void> {
  try {
    await saveOffline(t)
    toastAction(`«${t.title}» در برنامه ذخیره شد؛ بدون اینترنت هم پخش می‌شود`, { label: 'باشه', run: () => undefined }, { kind: 'ok', ms: 2600 })
  } catch (e) {
    if (e instanceof OfflineError && e.code === 'aborted') return
    const why = e instanceof OfflineError ? e.message : 'ذخیره ممکن نشد'
    toastAction(why, { label: 'دانلود مستقیم', run: () => void downloadAudio(t.src, t.title) }, { kind: 'warn', ms: 6000 })
  }
}

export function removeFromApp(ids: readonly string[], label: string): void {
  const marked = scheduleRemove(ids)
  if (marked.length === 0) return
  toastAction(`${label} حذف شد`, { label: 'بازگردانی', run: () => undoRemove(marked) }, { kind: 'info', ms: 5000 })
}

