/** منطق خالص ویرایش کتابخانه در استودیو (index.json هر کتاب + متن items/<id>.md). */
export interface LibAudio { id: string; label?: string; src: string; default?: boolean; part?: string; reciter?: string }
export interface LibItem { id: string; title: string; kind?: string; number?: number; occasions?: string[]; audios?: LibAudio[]; [k: string]: unknown }
export interface LibIndex { items: LibItem[]; [k: string]: unknown }
export const BOOKS = [{ id: 'mafatih', label: 'مفاتیح' }, { id: 'nahj', label: 'نهج‌البلاغه' }, { id: 'sahifa', label: 'صحیفه' }] as const
export const indexPath = (book: string) => `data/library/${book}/index.json`
export const textPath = (book: string, id: string) => `data/library/${book}/items/${id}.md`

/** با همان فرورفتگی فایل اصلی بنویس تا diff گیت کوچک بماند */
export function detectIndent(text: string): number {
  const m = /^\{\n( +)"/.exec(text)
  return m ? m[1].length : 1
}
export const serializeIndex = (idx: LibIndex, indent = 1): string => `${JSON.stringify(idx, null, indent)}\n`

export function patchItem(idx: LibIndex, id: string, patch: Partial<LibItem>): LibIndex {
  return { ...idx, items: idx.items.map((it) => {
    if (it.id !== id) return it
    const next: LibItem = { ...it, ...patch }
    if (!next.occasions?.length) delete next.occasions
    if (!next.audios?.length) { delete next.audios; delete next.audioMode }
    return next
  }) }
}

/** شناسهٔ صوت‌ها a1..an و حداکثر یک پیش‌فرض (اولی اگر هیچ‌کدام) */
export function normalizeAudios(list: readonly LibAudio[]): LibAudio[] {
  const rows = list.filter((a) => a.src.trim()).map((a) => ({ ...a, src: a.src.trim(), label: a.label?.trim() || undefined }))
  let def = rows.findIndex((a) => a.default)
  if (def < 0 && rows.length) def = 0
  return rows.map((a, i) => {
    const { default: _d, ...rest } = a
    return { ...rest, id: `a${i + 1}`, ...(i === def ? { default: true } : {}) }
  })
}

export function searchItems(items: readonly LibItem[], q: string): LibItem[] {
  const n = q.trim().toLowerCase()
  if (!n) return [...items]
  return items.filter((it) => it.title.toLowerCase().includes(n) || it.id.toLowerCase().includes(n) || String(it.number ?? '') === n)
}

/** هم‌ارز audioMode در scripts/lib/libraryCore.mjs (build آن را دوباره حساب نمی‌کند) */
export function audioModeOf(audios: readonly LibAudio[] | undefined): 'parts' | 'reciters' | undefined {
  if (!audios || audios.length < 2) return undefined
  const arabic = audios.filter((a) => a.part || /[\u064B-\u0652]/.test(a.label ?? '')).length
  return arabic * 2 > audios.length ? 'parts' : 'reciters'
}
