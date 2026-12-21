import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '../components/toast'
import { resolveArtist } from '../../scripts/lib/madahiCore.mjs'
import type { AliasMap } from './artistsAdmin'
import type { AdminBackend } from './github'
import { suggestCategories } from './madahiSuggest'
import { changedCount, matches, serializeMeta, setEntry, type Filter, type MetaEntry, type MetaMap, type RawMadahi } from './madahiMeta'

const ITEMS = 'data/madahi/items.json'
const META = 'data/madahi/meta.json'
const ALIASES = 'data/madahi/artists.json'
const FILTERS: { id: Filter; t: string }[] = [{ id: 'todo', t: 'بدون دسته' }, { id: 'tagged', t: 'دسته‌دار' }, { id: 'hidden', t: 'پنهان' }, { id: 'all', t: 'همه' }]

/**
 * تب «مداحی»: برای هر مورد آرشیو گوش بده، نام مداح و دسته/مناسبت را سریع انتخاب کن.
 * فقط `data/madahi/meta.json` را با همان `gh.commit` اتمی می‌نویسد؛ منطق انتشار اصلی داشبورد دست نخورده است.
 */
export function MadahiTab({ gh, categories }: { gh: AdminBackend | null; categories: { id: string; title: string }[] }) {
  const [items, setItems] = useState<RawMadahi[] | null>(null)
  const [base, setBase] = useState<{ text: string; meta: MetaMap }>({ text: '', meta: {} })
  const [meta, setMeta] = useState<MetaMap>({})
  const [aliases, setAliases] = useState<AliasMap>({})
  const [suggested, setSuggested] = useState(false)
  const [trail, setTrail] = useState<string[]>([]) // مواردِ رد/ذخیره‌شده برای «قبلی»
  const [forced, setForced] = useState<string | null>(null) // بازگشت به مورد قبلی حتی اگر دیگر با فیلتر نخواند
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState<Filter>('todo')
  const [skipped, setSkipped] = useState<string[]>([])
  const [curId, setCurId] = useState<string | null>(null)
  const [draft, setDraft] = useState<MetaEntry>({})
  const [auto, setAuto] = useState(true)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const lastK = useRef<string[]>([])
  const audio = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    if (!gh) return
    void (async () => {
      try {
        const [i, m, al] = await Promise.all([gh.getText(ITEMS), gh.getText(META), gh.getText(ALIASES)])
        setAliases(al ? (JSON.parse(al.text) as AliasMap) : {})
        if (!i) throw new Error('data/madahi/items.json در ریپو نیست')
        const parsed = m ? (JSON.parse(m.text) as MetaMap) : {}
        setItems(JSON.parse(i.text) as RawMadahi[])
        setBase({ text: m?.text ?? '', meta: parsed }); setMeta(parsed)
      } catch (e) { setErr(e instanceof Error ? e.message : 'بارگذاری انجام نشد') }
    })()
  }, [gh])

  const dirty = changedCount(base.meta, meta)
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const catIds = useMemo(() => categories.map((c) => c.id), [categories])
  /** نام مداح (فارسی‌شده) و دستهٔ پیشنهادی برای موردی که هنوز برچسب ندارد */
  const initDraft = (it: RawMadahi) => {
    const saved = meta[it.id]
    if (saved) { setDraft(saved); setSuggested(false); return }
    const a = resolveArtist(it.artist, aliases)
    const k = suggestCategories(it.title, a, catIds)
    setDraft({ a, k }); setSuggested(k.length > 0)
  }
  const queue = useMemo(() => (items ?? []).filter((it) => matches(filter, meta[it.id]) && !skipped.includes(it.id)), [items, meta, filter, skipped])
  const cur = (curId && items?.find((i) => i.id === curId && (i.id === forced || matches(filter, meta[i.id])))) || (forced ? items?.find((i) => i.id === forced) : undefined) || queue[0]
  useEffect(() => { if (cur && cur.id !== curId) { setCurId(cur.id); initDraft(cur) } }, [cur, curId, meta])
  const artists = useMemo(() => [...new Set([...(items ?? []).map((i) => resolveArtist(i.artist, aliases)), ...Object.values(meta).map((m) => m.a)].filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'fa')), [items, meta])
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.id, (items ?? []).filter((i) => matches(f.id, meta[i.id])).length])) as Record<Filter, number>, [items, meta])

  const go = (next: string | null) => { setCurId(next); if (auto) setTimeout(() => void audio.current?.play().catch(() => undefined), 150) }
  const nextAfter = (id: string) => queue.find((i) => i.id !== id)?.id ?? null
  const toggle = (c: string) => {
    const on = !draft.k?.includes(c)
    toast(`${on ? '✓ اضافه شد' : '✕ برداشته شد'}: ${categories.find((x) => x.id === c)?.title ?? c}`, on ? 'ok' : 'info', 1400)
    setSuggested(false); setDraft((d) => ({ ...d, k: d.k?.includes(c) ? d.k.filter((x) => x !== c) : [...(d.k ?? []), c] }))
  }
  const back = () => {
    const id = trail[trail.length - 1]
    if (!id) return
    setTrail((t) => t.slice(0, -1)); setSkipped((x) => x.filter((y) => y !== id)); setForced(id); setCurId(null)
    toast('بازگشت به مورد قبلی', 'info', 1200)
  }

  const saveNext = () => {
    if (!cur || !draft.k?.length) return
    lastK.current = draft.k
    const n = nextAfter(cur.id)
    // نام مداح فقط وقتی با نام خودکار فرق دارد در meta ذخیره می‌شود
    const auto = resolveArtist(cur.artist, aliases)
    setMeta((m) => setEntry(m, cur.id, { ...draft, a: draft.a?.trim() === auto ? undefined : draft.a, h: undefined }))
    setTrail((t) => [...t, cur.id]); setForced(null)
    toast(`✓ ذخیره شد${draft.a ? ` — ${draft.a}` : ''} · ${draft.k.length.toLocaleString('fa-IR')} دسته`, 'ok', 1600)
    setCurId(null); go(n)
  }
  const hide = () => { if (!cur) return; const n = nextAfter(cur.id); setMeta((m) => setEntry(m, cur.id, { ...draft, h: 1 })); setTrail((t) => [...t, cur.id]); setForced(null); toast('پنهان شد', 'info', 1400); setCurId(null); go(n) }
  const skip = () => { if (!cur) return; const n = nextAfter(cur.id); setSkipped((s) => [...s, cur.id]); setTrail((t) => [...t, cur.id]); setForced(null); setCurId(null); go(n) }
  const unhide = () => { if (!cur) return; setMeta((m) => setEntry(m, cur.id, { ...meta[cur.id], h: undefined })) }

  const commit = async () => {
    if (!gh || !dirty) return
    setBusy(true); setMsg('')
    try {
      const fresh = await gh.getText(META)
      if ((fresh?.text ?? '') !== base.text) { setMsg('فایل meta.json روی GitHub تغییر کرده است؛ صفحه را تازه کنید (تغییرات فعلی را از دست می‌دهید).'); return }
      const text = serializeMeta(meta)
      await gh.commit([{ path: META, text }], `مداحی: برچسب‌زنی ${dirty.toLocaleString('fa-IR')} مورد`)
      setBase({ text, meta }); setMsg('✔ ذخیره شد؛ پس از ساخت سایت (چند دقیقه) در اپ دیده می‌شود.')
    } catch (e) { setMsg(e instanceof Error ? e.message : 'ذخیره انجام نشد') } finally { setBusy(false) }
  }

  if (!gh) return <p className="adm-note">برای ادامه قفل را باز کنید.</p>
  if (err) return <p className="field-err" role="alert">{err}</p>
  if (!items) return <p className="adm-note" role="status">در حال بارگذاری آرشیو…</p>

  return (
    <div className="mdh">
      <div className="mdh__filters" role="group" aria-label="فیلتر">
        {FILTERS.map((f) => <button key={f.id} type="button" className={f.id === filter ? 'adm-tab adm-tab--on' : 'adm-tab'} onClick={() => { setFilter(f.id); setSkipped([]); setCurId(null) }}>{f.t} <small>{counts[f.id].toLocaleString('fa-IR')}</small></button>)}
      </div>

      {!cur ? <p className="adm-note">{filter === 'todo' ? '🎉 همهٔ موارد دسته دارند (یا رد شده‌اند).' : 'موردی در این فیلتر نیست.'}{skipped.length > 0 && <> <button type="button" className="link-btn" onClick={() => setSkipped([])}>نمایش ردشده‌ها</button></>}</p> : (
        <div className="mdh__card" key={cur.id}>
          <div className="mdh__head">
            {cur.cover && <img src={cur.cover} alt="" referrerPolicy="no-referrer" width={64} height={64} onError={(e) => { e.currentTarget.style.display = 'none' }} />}
            <div><strong>{cur.title}</strong><small>{cur.date} · #{cur.id}</small></div>
          </div>
          <audio ref={audio} controls preload="none" src={cur.src} autoPlay={false} className="mdh__audio" />
          <label className="mdh__auto"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> پخش خودکار مورد بعدی</label>

          <div className="adm-field"><label htmlFor="mdh-a">مداح</label>
            <input id="mdh-a" list="mdh-artists" value={draft.a ?? ''} onChange={(e) => setDraft((d) => ({ ...d, a: e.target.value }))} placeholder="مثلاً حاج مهدی رسولی" />
            <datalist id="mdh-artists">{artists.map((a) => <option key={a} value={a} />)}</datalist></div>
          <div className="adm-field"><label htmlFor="mdh-t">عنوان (اختیاری، برای اصلاح)</label>
            <input id="mdh-t" value={draft.t ?? ''} onChange={(e) => setDraft((d) => ({ ...d, t: e.target.value }))} placeholder={cur.title} /></div>

          {suggested && <p className="mdh__sug">✨ دسته‌ها پیشنهاد خودکار از روی عنوان است؛ اگر درست بود «ذخیره و بعدی»، وگرنه اصلاح کنید.</p>}
          <div className="mdh__cats" role="group" aria-label="موضوع / مناسبت">
            {categories.filter((c) => c.id !== 'other').map((c) => <button key={c.id} type="button" className={draft.k?.includes(c.id) ? (suggested ? 'chip chip--on chip--sug' : 'chip chip--on') : 'chip'} aria-pressed={!!draft.k?.includes(c.id)} onClick={() => toggle(c.id)}>{c.title}</button>)}
          </div>
          {lastK.current.length > 0 && <button type="button" className="link-btn" onClick={() => setDraft((d) => ({ ...d, k: lastK.current }))}>همان دستهٔ قبلی را بگذار</button>}

          <div className="mdh__act">
            <button type="button" className="btn btn--outline" disabled={trail.length === 0} onClick={back}>◀ قبلی</button>
            <button type="button" className="btn" disabled={!draft.k?.length} onClick={saveNext}>ذخیره و بعدی ▶</button>
            {meta[cur.id]?.h ? <button type="button" className="btn btn--outline" onClick={unhide}>برگرداندن از پنهان</button> : <button type="button" className="btn btn--outline" onClick={hide}>پنهان (نامناسب)</button>}
            <button type="button" className="btn btn--outline" onClick={skip}>رد شدن (بعدی)</button>
          </div>
        </div>
      )}

      <div className="mdh__bar">
        <span>{dirty ? `${dirty.toLocaleString('fa-IR')} تغییر ذخیره‌نشده` : 'بدون تغییر'}</span>
        <button type="button" className="btn" disabled={!dirty || busy} onClick={() => void commit()}>{busy ? 'در حال ذخیره…' : 'ذخیره روی GitHub'}</button>
      </div>
      {msg && <p className="adm-note" role="status">{msg}</p>}
    </div>
  )
}
