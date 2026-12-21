import { IconCheck, IconDownload } from '../../components/icons'
import { toastAction } from '../../components/toast'
import { useOffline, type OfflineTrack } from '../../lib/offline'
import { removeFromApp, saveToApp } from './offlineActions'

/** دکمهٔ «ذخیره در برنامه». حالت‌ها: دریافت نشده / در حال دریافت (درصد) / ذخیره‌شده ✓ */
export function DownloadButton({ track, title, className = 'row__fav' }: { track: OfflineTrack; title: string; className?: string }) {
  const off = useOffline()
  const saved = off.has(track.id)
  const busy = off.isSaving(track.id)
  const pct = off.percent(track.id)
  const click = () => {
    if (busy) return
    if (saved) {
      toastAction(`«${title}» در برنامه ذخیره است`, { label: 'حذف', run: () => removeFromApp([track.id], `«${title}»`) }, { ms: 4000 })
      return
    }
    void saveToApp(track)
  }
  return (
    <button type="button" className={`${className}${saved ? ' dl--on' : ''}${busy ? ' dl--busy' : ''}`} onClick={click} aria-busy={busy}
      aria-label={saved ? `${title} در برنامه ذخیره است` : busy ? `در حال ذخیرهٔ ${title}` : `ذخیرهٔ ${title} در برنامه`}>
      {busy ? <span className="dl__pct" aria-hidden>{pct !== undefined ? pct.toLocaleString('fa-IR') : '…'}</span>
        : saved ? <IconCheck size={20} aria-hidden /> : <IconDownload size={20} aria-hidden />}
    </button>
  )
}
