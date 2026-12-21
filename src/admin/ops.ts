/** گزارش/لاگ خودکار کارهای مالک (data/ops/log.json) + چک‌لیست مرحله‌ای.
 *  هر commit استودیو خودش یک ردیف به لاگ می‌افزاید (در همان commit اتمی)؛ نتیجهٔ تست‌های دستی با تب «گزارش» ثبت می‌شود.
 *  اگر GitHub در دسترس نبود، تغییرات به‌صورت بستهٔ JSON روی کامپیوتر ذخیره می‌شود (و بعداً از تب «گزارش» ارسال می‌شود). */
import type { AdminBackend, FileChange } from './github'

export const LOG_PATH = 'data/ops/log.json'
export const PENDING_KEY = 'haram-admin-pending-checks'
export const MAX_ENTRIES = 600

export type EntryKind = 'commit' | 'check' | 'verify' | 'note' | 'local-save' | 'local-send'
export interface LogEntry { id: string; t: string; kind: EntryKind; title: string; stepId?: string; status?: 'ok' | 'fail'; note?: string; files?: string[] }
export interface LogDoc { entries: LogEntry[] }

export const emptyLog = (): LogDoc => ({ entries: [] })
export function parseLog(text: string | undefined | null): LogDoc {
  if (!text) return emptyLog()
  try {
    const d = JSON.parse(text) as Partial<LogDoc>
    return { entries: Array.isArray(d.entries) ? d.entries.filter((e): e is LogEntry => !!e && typeof e.t === 'string' && typeof e.title === 'string') : [] }
  } catch { return emptyLog() }
}
export const serializeLog = (d: LogDoc) => `${JSON.stringify({ entries: d.entries.slice(-MAX_ENTRIES) }, null, 1)}\n`
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
export const addEntries = (d: LogDoc, es: LogEntry[]): LogDoc => ({ entries: [...d.entries, ...es] })

/** آخرین وضعیت هر گام چک‌لیست از روی لاگ (verify هم برای گام auto حساب می‌شود) */
export function stepStatus(d: LogDoc): Record<string, LogEntry> {
  const out: Record<string, LogEntry> = {}
  for (const e of d.entries) if (e.stepId && (e.kind === 'check' || e.kind === 'verify')) out[e.stepId] = e
  return out
}

const fmtDate = (iso: string) => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
const fmtTime = (iso: string) => new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
export const jalaliDate = fmtDate
export const jalaliTime = fmtTime

export function groupByDay(d: LogDoc): { day: string; items: LogEntry[] }[] {
  const by = new Map<string, LogEntry[]>()
  for (const e of [...d.entries].reverse()) { const k = fmtDate(e.t); by.set(k, [...(by.get(k) ?? []), e]) }
  return [...by].map(([day, items]) => ({ day, items }))
}

const ICON: Record<EntryKind, string> = { commit: '⬆', check: '☑', verify: '⚙', note: '📝', 'local-save': '💾', 'local-send': '📤' }
/** متن خوانا برای دانلود/فرستادن به Claude */
export function toText(d: LogDoc): string {
  return groupByDay(d).map((g) => `## ${g.day}\n${g.items.map((e) => `- ${fmtTime(e.t)} ${ICON[e.kind]} ${e.status === 'ok' ? '✔ ' : e.status === 'fail' ? '✖ ' : ''}${e.title}${e.stepId ? ` [${e.stepId}]` : ''}${e.note ? ` — ${e.note}` : ''}${e.files?.length ? ` (${e.files.length} فایل)` : ''}`).join('\n')}`).join('\n\n') || '(لاگ خالی است)'
}

export function download(name: string, text: string, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

/** خطای قطعی شبکه (نه خطای HTTP مثل ۴۰۹/۴۰۱): فقط در این حالت ذخیرهٔ محلی پیشنهاد می‌شود */
export function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  const m = e instanceof Error ? `${e.name} ${e.message}` : String(e)
  return e instanceof TypeError || /failed to fetch|network|load failed|اتصال|شبکه|اینترنت|offline/i.test(m)
}

export class LocalSavedError extends Error {
  readonly fileName: string
  constructor(fileName: string) { super(`⚠ GitHub در دسترس نبود؛ تغییرات فقط روی کامپیوتر شما ذخیره شد (${fileName}). وقتی اتصال برقرار شد، از تب «گزارش» ← «ارسال بستهٔ محلی» بفرستید.`); this.fileName = fileName; this.name = 'LocalSavedError' }
}

export interface PendingBundle { kind: 'haram-pending-commit'; createdAt: string; message: string; changes: FileChange[] }

const pendingKey = PENDING_KEY
export function readPending(): LogEntry[] {
  try { return JSON.parse(localStorage.getItem(pendingKey) ?? '[]') as LogEntry[] } catch { return [] }
}
export function writePending(es: LogEntry[]) { try { localStorage.setItem(pendingKey, JSON.stringify(es)) } catch { /* حافظه پر/ممنوع */ } }

/**
 * دور هر AdminBackend: هر commit → ردیف لاگ در همان commit؛ نتیجهٔ چک‌لیستِ منتظر ارسال هم همراهش می‌رود؛
 * خطای شبکه → دانلود بستهٔ JSON و پرتاب LocalSavedError (بدون commit).
 */
export function withOps(inner: AdminBackend, now: () => Date = () => new Date()): AdminBackend {
  const wrapped: AdminBackend = {
    get mode() { return inner.mode },
    get lastPush() { return inner.lastPush },
    getText: (p, at) => inner.getText(p, at),
    history: (n) => inner.history(n),
    runFor: (s) => inner.runFor(s),
    async commit(changes, message) {
      const t = now().toISOString()
      const pending = readPending()
      const own = changes.filter((c) => c.path !== LOG_PATH)
      const entries: LogEntry[] = [
        ...pending,
        ...(own.length ? [{ id: newId(), t, kind: 'commit' as const, title: message, files: own.map((c) => c.path) }] : []),
      ]
      let files: FileChange[] = changes
      try {
        const cur = parseLog((await inner.getText(LOG_PATH))?.text)
        files = [...own, { path: LOG_PATH, text: serializeLog(addEntries(cur, entries)) }]
      } catch { files = own } // لاگ هرگز مانع ذخیرهٔ محتوا نمی‌شود
      try {
        const sha = await inner.commit(files, own.length ? message : `${message} [skip ci]`)
        writePending([])
        return sha
      } catch (e) {
        if (!isNetworkError(e)) throw e
        const stamp = t.replace(/[:T]/g, '-').slice(0, 16)
        const name = `haram-pending-${stamp}.json`
        const bundle: PendingBundle = { kind: 'haram-pending-commit', createdAt: t, message, changes: own }
        download(name, JSON.stringify(bundle))
        writePending([...pending, { id: newId(), t, kind: 'local-save', title: `ذخیرهٔ محلی (GitHub در دسترس نبود): ${message}`, files: own.map((c) => c.path) }])
        throw new LocalSavedError(name)
      }
    },
  }
  return wrapped
}

export function parseBundle(text: string): PendingBundle {
  const b = JSON.parse(text) as Partial<PendingBundle>
  if (b.kind !== 'haram-pending-commit' || !Array.isArray(b.changes) || b.changes.some((c) => !c || typeof c.path !== 'string' || !c.path.startsWith('data/'))) throw new Error('این فایل بستهٔ معتبر استودیو نیست')
  return b as PendingBundle
}
