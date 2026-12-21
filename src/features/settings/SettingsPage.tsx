import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IconArrowBackUp, IconChevronRight, IconPlayerPlayFilled, IconTrash } from '../../components/icons'
import { toastAction } from '../../components/toast'
import { downloadBlob } from '../../lib/download'
import { getOfflineBlob, storageEstimate, useOffline } from '../../lib/offline'
import { UI_SCALES, setSettings, useSettings, type FontPref, type ThemePref } from '../../lib/settings'
import { readJson, removeKey, writeJson } from '../../lib/storage'
import { clearFavorites, restoreFavorites, useFavorites } from '../favorites/store'
import { usePlayer } from '../player/context'
import { removeFromApp } from '../player/offlineActions'

const mb = (n: number) => `${(n / 1_048_576).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} مگابایت`

function Seg<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; t: string }[]; onChange(v: T): void }) {
  return (
    <div className="set-row">
      <span className="set-row__l">{label}</span>
      <div className="seg" role="group" aria-label={label}>
        {options.map((o) => <button key={String(o.v)} type="button" className={o.v === value ? 'seg__b seg__b--on' : 'seg__b'} aria-pressed={o.v === value} onClick={() => onChange(o.v)}>{o.t}</button>)}
      </div>
    </div>
  )
}

export function SettingsPage() {
  const s = useSettings()
  const off = useOffline()
  const favs = useFavorites()
  const { play, stop, current } = usePlayer()
  const [est, setEst] = useState<{ usage: number; quota: number } | null>(null)
  useEffect(() => { void storageEstimate().then(setEst) }, [off.items.length])

  const wipeFavs = () => {
    const prev = [...favs]
    clearFavorites()
    toastAction('علاقه‌مندی‌ها پاک شد', { label: 'بازگردانی', run: () => restoreFavorites(prev) })
  }
  const wipeResume = () => {
    const prev = readJson<unknown>('haram.resume', null)
    stop(); removeKey('haram.resume')
    toastAction('«ادامهٔ پخش» پاک شد', { label: 'بازگردانی', run: () => { if (prev) writeJson('haram.resume', prev) } })
  }
  const saveFile = async (id: string, title: string) => {
    const b = await getOfflineBlob(id)
    if (b) downloadBlob(b, title)
  }

  return (
    <section className="settings">
      <Link to="/" className="back-link"><IconChevronRight size={18} aria-hidden /> بازگشت</Link>
      <h2 className="page-title">تنظیمات</h2>

      <h3 className="set-h">ظاهر برنامه</h3>
      <div className="set-card">
        <Seg<ThemePref> label="حالت رنگ" value={s.theme} onChange={(theme) => setSettings({ theme })} options={[{ v: 'system', t: 'خودکار' }, { v: 'light', t: 'روشن' }, { v: 'dark', t: 'شب' }]} />
        <Seg<FontPref> label="فونت" value={s.font} onChange={(font) => setSettings({ font })} options={[{ v: 'vazir', t: 'وزیرمتن' }, { v: 'naskh', t: 'نسخ' }, { v: 'system', t: 'سیستم' }]} />
        <Seg<number> label="اندازهٔ برنامه" value={s.ui} onChange={(ui) => setSettings({ ui })} options={UI_SCALES.map((v) => ({ v, t: `${Math.round(v * 100).toLocaleString('fa-IR')}٪` }))} />
        <p className="muted set-note">اندازهٔ متن دعاها را هم داخل خود صفحهٔ دعا با دکمهٔ Aa می‌توانید تغییر دهید.</p>
      </div>

      <h3 className="set-h">صوت‌های ذخیره‌شده در برنامه</h3>
      <div className="set-card">
        {est && (
          <p className="muted set-note">
            ذخیره‌ها: {mb(off.totalBytes)} · کل مصرف برنامه در این مرورگر: {mb(est.usage)} از {mb(est.quota)}
          </p>
        )}
        {off.items.length === 0 ? (
          <p className="muted set-note">هنوز صوتی ذخیره نکرده‌اید. روی دکمهٔ ⬇ کنار هر دعا یا نوا بزنید تا داخل برنامه ذخیره شود و بدون اینترنت هم پخش شود.</p>
        ) : (
          <>
            <ul className="set-list">
              {off.items.map((m) => (
                <li key={m.id}>
                  <button type="button" className="set-list__play" onClick={() => play({ id: m.id, title: m.title, subtitle: m.subtitle, src: m.src, cover: m.cover })} aria-label={`پخش ${m.title}`}><IconPlayerPlayFilled size={18} aria-hidden /></button>
                  <span className="set-list__t"><strong>{m.title}</strong><small>{m.subtitle ? `${m.subtitle} · ` : ''}{mb(m.size)}</small></span>
                  <button type="button" className="set-list__b" onClick={() => void saveFile(m.id, m.title)}>ذخیره در گوشی</button>
                  <button type="button" className="set-list__x" onClick={() => removeFromApp([m.id], `«${m.title}»`)} aria-label={`حذف ${m.title}`}><IconTrash size={18} aria-hidden /></button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn--outline btn--icon set-danger" onClick={() => removeFromApp(off.items.map((m) => m.id), `همهٔ ${off.items.length.toLocaleString('fa-IR')} صوت`)}><IconTrash size={16} aria-hidden /> حذف همهٔ صوت‌های ذخیره‌شده</button>
          </>
        )}
      </div>

      <h3 className="set-h">داده‌های این دستگاه</h3>
      <div className="set-card">
        <div className="set-row">
          <span className="set-row__l">علاقه‌مندی‌ها ({favs.length.toLocaleString('fa-IR')})</span>
          <button type="button" className="btn btn--outline" disabled={favs.length === 0} onClick={wipeFavs}>پاک کردن</button>
        </div>
        <div className="set-row">
          <span className="set-row__l">ادامهٔ پخش{current ? ` (${current.title})` : ''}</span>
          <button type="button" className="btn btn--outline" disabled={!current} onClick={wipeResume}>پاک کردن</button>
        </div>
        <p className="muted set-note"><IconArrowBackUp size={14} aria-hidden /> هر حذف تا ۵ ثانیه قابل بازگردانی است.</p>
      </div>
    </section>
  )
}
