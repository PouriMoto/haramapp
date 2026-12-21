import { useEffect, useMemo, useState } from 'react'
import { listArtists, renameArtist, serializeAliases, type AliasMap } from './artistsAdmin'
import type { AdminBackend } from './github'
import type { MetaMap, RawMadahi } from './madahiMeta'

const ITEMS = 'data/madahi/items.json'
const META = 'data/madahi/meta.json'
const ALIASES = 'data/madahi/artists.json'

/** تب «مداحان»: تغییر نام سراسری (فارسی‌سازی/اصلاح/ادغام). فقط data/madahi/artists.json نوشته می‌شود. */
export function ArtistsTab({ gh }: { gh: AdminBackend | null }) {
  const [items, setItems] = useState<RawMadahi[] | null>(null)
  const [meta, setMeta] = useState<MetaMap>({})
  const [base, setBase] = useState<{ text: string; map: AliasMap }>({ text: '', map: {} })
  const [map, setMap] = useState<AliasMap>({})
  const [edit, setEdit] = useState<{ from: string; to: string } | null>(null)
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!gh) return
    void (async () => {
      try {
        const [i, m, a] = await Promise.all([gh.getText(ITEMS), gh.getText(META), gh.getText(ALIASES)])
        if (!i) throw new Error('data/madahi/items.json در ریپو نیست')
        const am = a ? (JSON.parse(a.text) as AliasMap) : {}
        setItems(JSON.parse(i.text) as RawMadahi[]); setMeta(m ? (JSON.parse(m.text) as MetaMap) : {})
        setBase({ text: a?.text ?? '', map: am }); setMap(am)
      } catch (e) { setErr(e instanceof Error ? e.message : 'بارگذاری انجام نشد') }
    })()
  }, [gh])

  const rows = useMemo(() => listArtists(items ?? [], meta, map), [items, meta, map])
  const shown = rows.filter((r) => !q.trim() || r.name.includes(q.trim()))
  const dirty = serializeAliases(map) !== serializeAliases(base.map)
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const commit = async () => {
    if (!gh || !dirty) return
    setBusy(true); setMsg('')
    try {
      const fresh = await gh.getText(ALIASES)
      if ((fresh?.text ?? '') !== base.text) { setMsg('artists.json روی GitHub تغییر کرده است؛ صفحه را تازه کنید.'); return }
      const text = serializeAliases(map)
      await gh.commit([{ path: ALIASES, text }], 'مداحان: تغییر نام')
      setBase({ text, map }); setMsg('✔ ذخیره شد؛ پس از ساخت سایت در اپ دیده می‌شود.')
    } catch (e) { setMsg(e instanceof Error ? e.message : 'ذخیره انجام نشد') } finally { setBusy(false) }
  }

  if (!gh) return <p className="adm-note">برای ادامه قفل را باز کنید.</p>
  if (err) return <p className="field-err" role="alert">{err}</p>
  if (!items) return <p className="adm-note" role="status">در حال بارگذاری…</p>
  return (
    <div className="mdh">
      <div className="adm-bar"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجوی مداح" aria-label="جستجوی مداح" /></div>
      <p className="muted">نام جدید روی همهٔ مداحی‌های این مداح اعمال می‌شود. اگر نام را برابر مداح دیگری بگذارید، دو مداح یکی می‌شوند.</p>
      <ul className="adm-list">
        {shown.map((r) => (
          <li key={r.name} className="adm-item">
            {edit?.from === r.name ? (
              <div className="adm-publish__row">
                <input value={edit.to} onChange={(e) => setEdit({ from: r.name, to: e.target.value })} aria-label="نام جدید" autoFocus />
                <button type="button" className="btn" onClick={() => { setMap(renameArtist(map, rows, r.name, edit.to)); setEdit(null) }}>تأیید</button>
                <button type="button" className="btn btn--outline" onClick={() => setEdit(null)}>لغو</button>
              </div>
            ) : (
              <>
                <div className="adm-item__text"><strong>{r.name}</strong><span className="muted">{r.count.toLocaleString('fa-IR')} مداحی{/[A-Za-z]/.test(r.name) ? ' · نام لاتین' : ''}</span></div>
                <div className="adm-item__btns"><button type="button" onClick={() => setEdit({ from: r.name, to: r.name })}>تغییر نام</button></div>
              </>
            )}
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="muted">مداحی با نام ثبت‌شده‌ای پیدا نشد (بیشتر موارد آرشیو بدون نام مداح‌اند؛ از تب «مداحی» نام بدهید).</p>}
      <div className="mdh__bar">
        <span>{dirty ? 'تغییر ذخیره‌نشده' : 'بدون تغییر'}</span>
        <button type="button" className="btn" disabled={!dirty || busy} onClick={() => void commit()}>{busy ? 'در حال ذخیره…' : 'ذخیره روی GitHub'}</button>
      </div>
      {msg && <p className="adm-note" role="status">{msg}</p>}
    </div>
  )
}
