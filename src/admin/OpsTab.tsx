import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from '../components/toast'
import checklist from '../../data/ops/checklist.json'
import type { AdminBackend } from './github'
import { LOG_PATH, addEntries, download, groupByDay, jalaliTime, newId, parseBundle, parseLog, readPending, stepStatus, toText, writePending, type LogDoc, type LogEntry } from './ops'
import { copyText } from '../lib/copy'

interface Step { id: string; title: string; how: string[]; cmd?: string; auto?: string }
interface Group { id: string; title: string; steps: Step[] }
const GROUPS = checklist.groups as Group[]
const ALL = GROUPS.flatMap((g) => g.steps)

/** تب «گزارش»: چک‌لیست مرحله‌ای انتشار + لاگ تاریخ‌دار (دانلودی) + ارسال بستهٔ محلی. */
export function OpsTab({ gh }: { gh: AdminBackend | null }) {
  const [log, setLog] = useState<LogDoc>({ entries: [] })
  const [pending, setPending] = useState<LogEntry[]>(() => readPending())
  const [open, setOpen] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!gh) return
    try { setLog(parseLog((await gh.getText(LOG_PATH))?.text)); setErr('') } catch (e) { setErr(e instanceof Error ? e.message : 'بارگذاری لاگ انجام نشد') }
  }, [gh])
  useEffect(() => { void load() }, [load])

  const merged = useMemo(() => addEntries(log, pending), [log, pending])
  const status = useMemo(() => stepStatus(merged), [merged])
  const done = ALL.filter((s) => status[s.id]?.status === 'ok').length
  const checks = pending.filter((e) => e.kind === 'check' || e.kind === 'note')

  const mark = (s: Step, st: 'ok' | 'fail') => {
    if (st === 'fail' && !note.trim()) { toast('برای «مشکل دارد» یک توضیح کوتاه بنویسید', 'warn'); return }
    const e: LogEntry = { id: newId(), t: new Date().toISOString(), kind: 'check', title: s.title, stepId: s.id, status: st, ...(note.trim() ? { note: note.trim() } : {}) }
    const next = [...pending, e]
    setPending(next); writePending(next); setNote(''); setOpen(null)
    toast(st === 'ok' ? `✓ ثبت شد: ${s.title}` : `✕ مشکل ثبت شد: ${s.title}`, st === 'ok' ? 'ok' : 'warn', 1800)
  }
  const addNote = () => {
    if (!note.trim()) return
    const next = [...pending, { id: newId(), t: new Date().toISOString(), kind: 'note' as const, title: note.trim() }]
    setPending(next); writePending(next); setNote(''); toast('یادداشت ثبت شد', 'ok', 1400)
  }
  const save = async () => {
    if (!gh || !pending.length) return
    setBusy(true)
    try {
      await gh.commit([], 'ثبت گزارش مالک') // ردیف‌های منتظر در همین commit به لاگ می‌روند ([skip ci]: انتشار دوباره راه نمی‌اندازد)
      setPending([]); await load(); toast('گزارش روی GitHub ذخیره شد', 'ok')
    } catch (e) { toast(e instanceof Error ? e.message : 'ذخیره نشد', 'warn', 6000) } finally { setBusy(false) }
  }
  const sendBundle = async (file: File | undefined) => {
    if (!gh || !file) return
    setBusy(true)
    try {
      const b = parseBundle(await file.text())
      if (!window.confirm(`«${b.message}» با ${b.changes.length.toLocaleString('fa-IR')} فایل روی GitHub ارسال شود؟ (فایل‌ها با نسخهٔ فعلی ریپو جایگزین می‌شوند)`)) return
      await gh.commit(b.changes, `${b.message} (ارسال بستهٔ محلی ${b.createdAt.slice(0, 10)})`)
      toast('بستهٔ محلی ارسال شد', 'ok'); await load()
    } catch (e) { toast(e instanceof Error ? e.message : 'ارسال نشد', 'warn', 6000) } finally { setBusy(false) }
  }

  if (!gh) return <p className="adm-note">برای ادامه قفل را باز کنید.</p>
  const days = groupByDay(merged)
  const stamp = new Date().toISOString().slice(0, 10)
  return (
    <div className="ops">
      <div className="ops__top">
        <strong>{checklist.title}</strong>
        <span className="ops__prog" aria-label="پیشرفت"><i style={{ width: `${(done / ALL.length) * 100}%` }} /></span>
        <span className="muted">{done.toLocaleString('fa-IR')} از {ALL.length.toLocaleString('fa-IR')} گام انجام شد</span>
      </div>
      {err && <p className="field-err" role="alert">{err}</p>}

      {GROUPS.map((g) => (
        <section key={g.id} className="ops__group">
          <h3>{g.title}</h3>
          {g.steps.map((s) => {
            const st = status[s.id]
            const isOpen = open === s.id
            return (
              <div key={s.id} className={`ops__step${st?.status === 'ok' ? ' ops__step--ok' : st?.status === 'fail' ? ' ops__step--fail' : ''}`}>
                <button type="button" className="ops__head" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : s.id); setNote('') }}>
                  <span className="ops__dot" aria-hidden>{st?.status === 'ok' ? '✓' : st?.status === 'fail' ? '✕' : '○'}</span>
                  <span className="ops__t"><strong>{s.title}</strong>{st && <small>{st.status === 'ok' ? 'انجام شد' : 'مشکل دارد'} · {jalaliTime(st.t)}{st.note ? ` · ${st.note}` : ''}</small>}</span>
                </button>
                {isOpen && (
                  <div className="ops__body">
                    <ol>{s.how.map((h) => <li key={h}>{h}</li>)}</ol>
                    {s.cmd && <div className="ops__cmd"><code dir="ltr">{s.cmd}</code><button type="button" onClick={() => void copyText(s.cmd as string).then(() => toast('کپی شد', 'ok', 1200))}>کپی</button></div>}
                    {s.auto === 'verify' && <p className="muted">این گام با اجرای دستور بالا خودکار در لاگ ثبت می‌شود (data/ops/log.json)؛ دستی هم می‌توانید علامت بزنید.</p>}
                    <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="توضیح (برای «مشکل دارد» الزامی)" aria-label="توضیح" />
                    <div className="mdh__act">
                      <button type="button" className="btn" onClick={() => mark(s, 'ok')}>✓ انجام شد</button>
                      <button type="button" className="btn btn--outline adm-danger" onClick={() => mark(s, 'fail')}>✕ مشکل دارد</button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </section>
      ))}

      <section className="ops__group">
        <h3>یادداشت آزاد</h3>
        <div className="adm-publish__row"><input value={open ? '' : note} disabled={!!open} onChange={(e) => setNote(e.target.value)} placeholder="هر چه انجام دادید یا دیدید…" aria-label="یادداشت" /><button type="button" className="btn btn--outline" disabled={!!open || !note.trim()} onClick={addNote}>ثبت</button></div>
      </section>

      <div className="mdh__bar">
        <span>{checks.length ? `${checks.length.toLocaleString('fa-IR')} مورد ذخیره‌نشده در GitHub` : 'همه چیز ذخیره است'}</span>
        <button type="button" className="btn" disabled={!checks.length || busy} onClick={() => void save()}>{busy ? '…' : 'ذخیرهٔ گزارش'}</button>
      </div>

      <section className="ops__group">
        <h3>لاگ (به تاریخ)</h3>
        <div className="mdh__act">
          <button type="button" className="btn btn--outline" onClick={() => download(`haram-log-${stamp}.json`, `${JSON.stringify(merged, null, 1)}\n`)}>دانلود JSON</button>
          <button type="button" className="btn btn--outline" onClick={() => download(`haram-log-${stamp}.txt`, toText(merged), 'text/plain')}>دانلود متن</button>
          <label className="btn btn--outline ops__file">ارسال بستهٔ محلی<input type="file" accept="application/json,.json" hidden onChange={(e) => { void sendBundle(e.target.files?.[0]); e.target.value = '' }} /></label>
        </div>
        {days.length === 0 && <p className="muted">هنوز چیزی ثبت نشده است.</p>}
        {days.map((d) => (
          <div key={d.day} className="ops__day">
            <h4>{d.day}</h4>
            <ul>{d.items.map((e) => <li key={e.id} className={e.status === 'fail' ? 'field-err' : ''}><time>{jalaliTime(e.t)}</time> {e.status === 'ok' ? '✔ ' : e.status === 'fail' ? '✖ ' : ''}{e.title}{e.note ? ` — ${e.note}` : ''}{e.files?.length ? <small className="muted"> · {e.files.length.toLocaleString('fa-IR')} فایل</small> : null}</li>)}</ul>
          </div>
        ))}
      </section>
    </div>
  )
}
