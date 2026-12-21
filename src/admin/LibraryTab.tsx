import { useEffect, useMemo, useState } from 'react'
import type { AdminBackend } from './github'
import { BOOKS, audioModeOf, detectIndent, indexPath, normalizeAudios, patchItem, searchItems, serializeIndex, textPath, type LibAudio, type LibIndex, type LibItem } from './libraryEdit'

const SHOW = 40
interface Draft { title: string; occasions: string[]; audios: LibAudio[]; text: string }

/**
 * تب «کتابخانه»: ویرایش عنوان، متن، مناسبت‌ها و صوت‌های مفاتیح/نهج‌البلاغه/صحیفه.
 * فقط data/library/<book>/index.json و items/<id>.md را با همان gh.commit اتمی می‌نویسد.
 */
export function LibraryTab({ gh, occasions }: { gh: AdminBackend | null; occasions: { id: string; title: string }[] }) {
  const [book, setBook] = useState<string>('mafatih')
  const [base, setBase] = useState<{ text: string; idx: LibIndex; indent: number } | null>(null)
  const [idx, setIdx] = useState<LibIndex | null>(null)
  const [texts, setTexts] = useState<Record<string, { base: string; text: string }>>({})
  const [q, setQ] = useState('')
  const [more, setMore] = useState(SHOW)
  const [curId, setCurId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!gh) return
    setBase(null); setIdx(null); setCurId(null); setDraft(null); setTexts({}); setErr(''); setMsg('')
    void (async () => {
      try {
        const f = await gh.getText(indexPath(book))
        if (!f) throw new Error(`${indexPath(book)} در ریپو نیست`)
        const parsed = JSON.parse(f.text) as LibIndex
        setBase({ text: f.text, idx: parsed, indent: detectIndent(f.text) }); setIdx(parsed)
      } catch (e) { setErr(e instanceof Error ? e.message : 'بارگذاری انجام نشد') }
    })()
  }, [gh, book])

  const changedIds = useMemo(() => {
    if (!base || !idx) return []
    const old = new Map(base.idx.items.map((i) => [i.id, JSON.stringify(i)]))
    return idx.items.filter((i) => old.get(i.id) !== JSON.stringify(i)).map((i) => i.id)
  }, [base, idx])
  const changedTexts = Object.entries(texts).filter(([, t]) => t.text !== t.base).map(([id]) => id)
  const dirty = new Set([...changedIds, ...changedTexts]).size

  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const found = useMemo(() => searchItems(idx?.items ?? [], q), [idx, q])
  const cur = idx?.items.find((i) => i.id === curId)

  const open = async (it: LibItem) => {
    if (!gh) return
    setMsg(''); setCurId(it.id)
    let t = texts[it.id]
    if (!t) {
      try {
        const f = await gh.getText(textPath(book, it.id))
        t = { base: f?.text ?? '', text: f?.text ?? '' }
        setTexts((s) => ({ ...s, [it.id]: t! }))
      } catch (e) { setMsg(e instanceof Error ? e.message : 'خواندن متن انجام نشد'); return }
    }
    setDraft({ title: it.title, occasions: it.occasions ?? [], audios: it.audios ?? [], text: t.text })
  }

  const apply = () => {
    if (!idx || !cur || !draft) return
    const audios = normalizeAudios(draft.audios)
    setIdx(patchItem(idx, cur.id, { title: draft.title.trim() || cur.title, occasions: draft.occasions, audios, audioMode: audioModeOf(audios) }))
    setTexts((s) => ({ ...s, [cur.id]: { base: s[cur.id]?.base ?? '', text: draft.text } }))
    setCurId(null); setDraft(null)
  }

  const commit = async () => {
    if (!gh || !base || !idx || !dirty) return
    setBusy(true); setMsg('')
    try {
      const fresh = await gh.getText(indexPath(book))
      if (fresh?.text !== base.text) { setMsg('index.json روی GitHub تغییر کرده است؛ صفحه را تازه کنید.'); return }
      const files: { path: string; text: string }[] = []
      if (changedIds.length) files.push({ path: indexPath(book), text: serializeIndex(idx, base.indent) })
      for (const id of changedTexts) files.push({ path: textPath(book, id), text: texts[id].text.endsWith('\n') ? texts[id].text : `${texts[id].text}\n` })
      await gh.commit(files, `کتابخانه (${book}): ویرایش ${dirty.toLocaleString('fa-IR')} مورد`)
      const text = files[0]?.path === indexPath(book) ? files[0].text : base.text
      setBase({ text, idx, indent: base.indent })
      setTexts((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { base: v.text, text: v.text }])))
      setMsg('✔ ذخیره شد؛ پس از ساخت سایت (چند دقیقه) در اپ دیده می‌شود.')
    } catch (e) { setMsg(e instanceof Error ? e.message : 'ذخیره انجام نشد') } finally { setBusy(false) }
  }

  const setAudio = (i: number, p: Partial<LibAudio>) => setDraft((d) => d && ({ ...d, audios: d.audios.map((a, j) => (j === i ? { ...a, ...p } : a)) }))

  if (!gh) return <p className="adm-note">برای ادامه قفل را باز کنید.</p>
  return (
    <div className="lib-ed">
      <div className="mdh__filters" role="group" aria-label="کتاب">
        {BOOKS.map((b) => <button key={b.id} type="button" className={b.id === book ? 'adm-tab adm-tab--on' : 'adm-tab'} disabled={!!dirty && b.id !== book} onClick={() => setBook(b.id)}>{b.label}</button>)}
      </div>
      {err && <p className="field-err" role="alert">{err}</p>}
      {!idx && !err && <p className="adm-note" role="status">در حال بارگذاری…</p>}
      {idx && !cur && (
        <>
          <div className="adm-bar"><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setMore(SHOW) }} placeholder="جستجو در عنوان، شناسه یا شمارهٔ آیتم" aria-label="جستجو" /></div>
          <ul className="adm-list">
            {found.slice(0, more).map((it) => (
              <li key={it.id} className="adm-item">
                <div className="adm-item__text">
                  <strong>{it.title}</strong>
                  <span className="muted" dir="ltr">{it.id}{it.audios?.length ? ` · 🎧${it.audios.length}` : ''}{it.occasions?.length ? ` · 📅${it.occasions.length}` : ''}{changedIds.includes(it.id) || changedTexts.includes(it.id) ? ' · ✎' : ''}</span>
                </div>
                <div className="adm-item__btns"><button type="button" onClick={() => void open(it)}>ویرایش</button></div>
              </li>
            ))}
          </ul>
          {found.length > more && <button type="button" className="btn btn--outline" onClick={() => setMore((m) => m + SHOW)}>نمایش بیشتر ({(found.length - more).toLocaleString('fa-IR')})</button>}
          {found.length === 0 && <p className="muted">موردی پیدا نشد.</p>}
        </>
      )}

      {cur && draft && (
        <div className="mdh__card">
          <strong>{cur.title}</strong><small className="muted" dir="ltr">{cur.id}</small>
          <div className="adm-field"><label htmlFor="le-t">عنوان</label><input id="le-t" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></div>
          <div className="adm-field"><label>مناسبت‌های مرتبط</label>
            <div className="mdh__cats" role="group" aria-label="مناسبت‌ها">
              {occasions.map((o) => { const on = draft.occasions.includes(o.id); return <button key={o.id} type="button" className={on ? 'chip chip--on' : 'chip'} aria-pressed={on} onClick={() => setDraft({ ...draft, occasions: on ? draft.occasions.filter((x) => x !== o.id) : [...draft.occasions, o.id] })}>{o.title}</button> })}
            </div></div>
          <div className="adm-field"><label>صوت‌ها ({draft.audios.length.toLocaleString('fa-IR')})</label>
            {draft.audios.map((a, i) => (
              <div key={`${a.id}-${i}`} className="adm-account">
                <input value={a.label ?? ''} onChange={(e) => setAudio(i, { label: e.target.value })} placeholder="برچسب (قاری یا بخش)" aria-label="برچسب صوت" />
                <input dir="ltr" value={a.src} onChange={(e) => setAudio(i, { src: e.target.value })} placeholder="https://…mp3" aria-label="لینک صوت" />
                <div className="adm-item__btns">
                  <label className="adm-check"><input type="radio" name="le-def" checked={!!a.default} onChange={() => setDraft({ ...draft, audios: draft.audios.map((x, j) => ({ ...x, default: j === i })) })} /> پیش‌فرض</label>
                  <button type="button" className="adm-danger" onClick={() => setDraft({ ...draft, audios: draft.audios.filter((_, j) => j !== i) })}>حذف</button>
                </div>
              </div>
            ))}
            <button type="button" className="btn btn--outline" onClick={() => setDraft({ ...draft, audios: [...draft.audios, { id: 'new', src: '' }] })}>+ صوت</button>
          </div>
          <div className="adm-field"><label htmlFor="le-x">متن (Markdown)</label><textarea id="le-x" rows={12} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} /></div>
          <div className="mdh__act">
            <button type="button" className="btn" onClick={apply}>اعمال در پیش‌نویس</button>
            <button type="button" className="btn btn--outline" onClick={() => { setCurId(null); setDraft(null) }}>بازگشت</button>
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
