/**
 * ذخیرهٔ آفلاین صوت داخل خود برنامه (IndexedDB) تا هر بار از لینک اصلی دریافت نشود.
 * دو مخزن: `meta` (سبک؛ برای فهرست) و `blobs` (خود فایل). شناسه = شناسهٔ Track (`music:…`, `prayer:…`).
 * حذف دوفازی است: ابتدا «معوق» (از فهرست و پخش پنهان، ولی فایل هست) و بعد از ۵ ثانیه واقعاً پاک می‌شود؛
 * در این مدت `undoRemove` همه‌چیز را برمی‌گرداند. اگر برنامه وسط مهلت بسته شود، چیزی از دست نمی‌رود.
 * ⚠ دریافت فقط وقتی ممکن است که میزبان فایل CORS بدهد؛ وگرنه `saveOffline` خطای `cors` می‌دهد.
 */
import { useSyncExternalStore } from 'react'

export interface OfflineMeta {
  id: string
  title: string
  subtitle?: string
  cover?: string
  src: string
  size: number
  type: string
  savedAt: number
}
export interface OfflineTrack { id: string; title: string; subtitle?: string; cover?: string; src: string }

export class OfflineError extends Error {
  code: 'cors' | 'http' | 'quota' | 'unsupported' | 'aborted'
  constructor(code: 'cors' | 'http' | 'quota' | 'unsupported' | 'aborted', message: string) { super(message); this.code = code }
}

export const UNDO_MS = 5000
const DB = 'haram-offline'
const META = 'meta'
const BLOBS = 'blobs'

let dbp: Promise<IDBDatabase> | undefined
function open(): Promise<IDBDatabase> {
  if (dbp) return dbp
  const p = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new OfflineError('unsupported', 'ذخیره‌سازی در این مرورگر پشتیبانی نمی‌شود'))
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => {
      r.result.createObjectStore(META, { keyPath: 'id' })
      r.result.createObjectStore(BLOBS)
    }
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(new OfflineError('unsupported', 'باز کردن حافظهٔ برنامه ممکن نشد'))
  })
  dbp = p
  p.catch(() => { if (dbp === p) dbp = undefined })
  return p
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
}
function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error ?? new Error('abort'))
  })
}

// ───── وضعیت واکنشی ─────
let metas: readonly OfflineMeta[] = []
let loaded = false
const pending = new Set<string>() // حذف معوق
const saving = new Set<string>() // در حال دریافت
const progress = new Map<string, number>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const listeners = new Set<() => void>()
let version = 0
const emit = () => { version++; cache = undefined; listeners.forEach((l) => l()) }
let cache: OfflineSnapshot | undefined

export interface OfflineSnapshot {
  loaded: boolean
  /** فایل‌های ذخیره‌شده (بدون موارد در انتظار حذف)، تازه‌ترین اول */
  items: readonly OfflineMeta[]
  has(id: string): boolean
  isSaving(id: string): boolean
  percent(id: string): number | undefined
  totalBytes: number
}
function snapshot(): OfflineSnapshot {
  if (cache) return cache
  const items = metas.filter((m) => !pending.has(m.id)).sort((a, b) => b.savedAt - a.savedAt)
  const ids = new Set(items.map((m) => m.id))
  cache = {
    loaded, items,
    has: (id) => ids.has(id),
    isSaving: (id) => saving.has(id),
    percent: (id) => progress.get(id),
    totalBytes: items.reduce((s, m) => s + m.size, 0),
  }
  return cache
}

export async function initOffline(): Promise<void> {
  if (loaded) return
  try {
    const db = await open()
    metas = await req(db.transaction(META).objectStore(META).getAll() as IDBRequest<OfflineMeta[]>)
  } catch { metas = [] }
  loaded = true
  emit()
  // آدرس‌های blob را از پیش می‌سازیم (فقط دستگیره؛ داده بارگذاری نمی‌شود) تا پخش بلافاصله و هم‌زمان با لمس شروع شود
  setTimeout(() => { void (async () => { for (const m of metas.slice(0, 40)) await offlineUrl(m.id) })() }, 300)
}

export function useOffline(): OfflineSnapshot {
  void initOffline()
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, snapshot, snapshot)
}

// ───── ذخیره ─────
/** دریافت کامل فایل و ذخیره در IndexedDB. `onProgress` درصد ۰..۱۰۰ (اگر Content-Length باشد). */
export async function saveOffline(t: OfflineTrack): Promise<OfflineMeta> {
  if (saving.has(t.id)) throw new OfflineError('aborted', 'در حال ذخیره است')
  saving.add(t.id); progress.delete(t.id); emit()
  try {
    let res: Response
    try { res = await fetch(t.src, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }) }
    catch { throw new OfflineError('cors', 'میزبان فایل اجازهٔ ذخیره در برنامه را نمی‌دهد') }
    if (!res.ok) throw new OfflineError('http', `دریافت فایل ممکن نشد (${res.status})`)
    const total = Number(res.headers.get('content-length')) || 0
    const type = res.headers.get('content-type')?.split(';')[0] || 'audio/mpeg'
    let blob: Blob
    if (res.body && total > 0) {
      const reader = res.body.getReader()
      const chunks: Uint8Array<ArrayBuffer>[] = []
      let got = 0
      for (;;) {
        const { done: end, value } = await reader.read()
        if (end) break
        chunks.push(value as Uint8Array<ArrayBuffer>); got += value.length
        progress.set(t.id, Math.min(99, Math.round((got / total) * 100))); emit()
      }
      blob = new Blob(chunks, { type })
    } else blob = await res.blob()
    if (blob.size === 0) throw new OfflineError('http', 'فایل خالی بود')
    const meta: OfflineMeta = { id: t.id, title: t.title, subtitle: t.subtitle, cover: t.cover, src: t.src, size: blob.size, type: blob.type || type, savedAt: Date.now() }
    const db = await open()
    const tx = db.transaction([META, BLOBS], 'readwrite')
    tx.objectStore(META).put(meta)
    tx.objectStore(BLOBS).put(blob, t.id)
    try { await done(tx) } catch (e) {
      const name = (e as { name?: string } | null)?.name
      throw new OfflineError(name === 'QuotaExceededError' ? 'quota' : 'unsupported', name === 'QuotaExceededError' ? 'فضای ذخیره‌سازی مرورگر پر است' : 'ذخیره در حافظهٔ برنامه ممکن نشد')
    }
    metas = [...metas.filter((m) => m.id !== t.id), meta]
    revoke(t.id)
    void persistStorage()
    return meta
  } finally {
    saving.delete(t.id); progress.delete(t.id); emit()
  }
}

/** از مرورگر بخواه ذخیره‌ها را خودکار پاک نکند (اگر بتواند). */
export async function persistStorage(): Promise<boolean> {
  try { return (await navigator.storage?.persist?.()) ?? false } catch { return false }
}

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.()
    return e?.quota ? { usage: e.usage ?? 0, quota: e.quota } : null
  } catch { return null }
}

// ───── خواندن/پخش ─────
const urls = new Map<string, string>()
function revoke(id: string) { const u = urls.get(id); if (u) { URL.revokeObjectURL(u); urls.delete(id) } }

export async function getOfflineBlob(id: string): Promise<Blob | undefined> {
  try { return (await req((await open()).transaction(BLOBS).objectStore(BLOBS).get(id))) as Blob | undefined } catch { return undefined }
}

/** هم‌زمان: آدرس blob اگر قبلاً ساخته شده باشد (برای شروع پخش بدون از دست رفتن «لمس کاربر» در iOS) */
export function offlineUrlCached(id: string): string | undefined { return pending.has(id) ? undefined : urls.get(id) }
/** هم‌زمان: آیا این صوت داخل برنامه ذخیره است؟ */
export function isOffline(id: string): boolean { return !pending.has(id) && metas.some((m) => m.id === id) }

/** آدرس blob برای پخش؛ اگر ذخیره نشده یا حذفِ معوق است undefined. */
export async function offlineUrl(id: string): Promise<string | undefined> {
  await initOffline()
  if (pending.has(id) || !metas.some((m) => m.id === id)) return undefined
  const known = urls.get(id)
  if (known) return known
  const blob = await getOfflineBlob(id)
  if (!blob) return undefined
  const u = URL.createObjectURL(blob)
  urls.set(id, u)
  return u
}

// ───── حذف با بازگردانی ─────
async function reallyDelete(ids: readonly string[]) {
  try {
    const db = await open()
    const tx = db.transaction([META, BLOBS], 'readwrite')
    for (const id of ids) { tx.objectStore(META).delete(id); tx.objectStore(BLOBS).delete(id) }
    await done(tx)
  } catch { /* در تلاش بعدی دوباره حذف می‌شود */ }
  for (const id of ids) revoke(id)
  const gone = new Set(ids)
  metas = metas.filter((m) => !gone.has(m.id))
  for (const id of ids) { pending.delete(id); timers.delete(id) }
  emit()
}

/** حذف معوق: بعد از `UNDO_MS` واقعاً پاک می‌شود. شناسه‌هایی که برای حذف علامت خوردند برمی‌گردند. */
export function scheduleRemove(ids: readonly string[], ms = UNDO_MS): string[] {
  const mine = ids.filter((id) => metas.some((m) => m.id === id) && !pending.has(id))
  if (mine.length === 0) return []
  for (const id of mine) pending.add(id)
  emit()
  const t = setTimeout(() => { void reallyDelete(mine) }, ms)
  for (const id of mine) timers.set(id, t)
  return mine
}

/** بازگرداندن (قبل از پایان مهلت) */
export function undoRemove(ids: readonly string[]): void {
  const timersToClear = new Set<ReturnType<typeof setTimeout>>()
  for (const id of ids) {
    if (!pending.has(id)) continue
    pending.delete(id)
    const t = timers.get(id)
    if (t) timersToClear.add(t)
    timers.delete(id)
  }
  // اگر یک تایمر برای چند شناسه بود و فقط بعضی برگردانده شدند، بقیه را دوباره زمان‌بندی کن
  for (const t of timersToClear) {
    clearTimeout(t)
    const rest = [...timers.entries()].filter(([, x]) => x === t).map(([id]) => id)
    if (rest.length) { const nt = setTimeout(() => { void reallyDelete(rest) }, UNDO_MS); for (const id of rest) timers.set(id, nt) }
  }
  emit()
}

/** فقط برای تست */
export function __resetOfflineForTests(): void {
  for (const t of new Set(timers.values())) clearTimeout(t)
  timers.clear(); pending.clear(); saving.clear(); progress.clear(); urls.clear()
  metas = []; loaded = false; dbp = undefined; cache = undefined; version = 0
}
export const __version = () => version
