// کتابخانه (مفاتیح / صحیفه / نهج‌البلاغه): انواع، پارسر، جستجو و تبدیل به Prayer برای پخش.
// دادهٔ ایندکس‌ها تنبل بارگذاری می‌شود (public/content/library/…)؛ هیچ‌کدام در manifest نیست.
import { useQuery } from '@tanstack/react-query'
import { env } from '../config/env'
import { ApiError } from '../data/errors'
import { normalizeSearch } from '../lib/text'
import { fetchJson } from './hooks'
import { mediaUrl } from './manifest'
import type { AudioChoice, Prayer } from './types'

export type BookId = 'mafatih' | 'sahifa' | 'nahj'
export const BOOK_IDS: BookId[] = ['mafatih', 'sahifa', 'nahj']

export interface LibBook { id: string; title: string; subtitle?: string; cover?: string; count: number; order: number }
export interface LibChapter { id: string; part?: string; title: string; count?: number }
export interface LibPart { id: string; title: string }
export interface LibItem {
  id: string
  title: string
  kind: string
  number?: number
  label?: string
  group?: string
  chapter?: string
  audios?: AudioChoice[]
  audioMode?: 'parts' | 'reciters'
}
export interface LibIndex { parts: LibPart[]; chapters: LibChapter[]; items: LibItem[] }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const s = (v: unknown): v is string => typeof v === 'string' && v.length > 0

export function parseBooks(raw: unknown): LibBook[] {
  const list = isObj(raw) && Array.isArray(raw.books) ? raw.books : []
  return list.flatMap((b, i): LibBook[] => (isObj(b) && s(b.id) && s(b.title)
    ? [{ id: b.id, title: b.title, subtitle: s(b.subtitle) ? b.subtitle : undefined, cover: s(b.cover) ? b.cover : undefined, count: typeof b.count === 'number' ? b.count : 0, order: typeof b.order === 'number' ? b.order : i }]
    : [])).sort((a, b) => a.order - b.order)
}

export function parseIndex(raw: unknown): LibIndex {
  const o = isObj(raw) ? raw : {}
  const arr = (v: unknown) => (Array.isArray(v) ? v : [])
  return {
    parts: arr(o.parts).flatMap((p): LibPart[] => (isObj(p) && s(p.id) && s(p.title) ? [{ id: p.id, title: p.title }] : [])),
    chapters: arr(o.chapters).flatMap((c): LibChapter[] => (isObj(c) && s(c.id) && s(c.title) ? [{ id: c.id, title: c.title, part: s(c.part) ? c.part : undefined, count: typeof c.count === 'number' ? c.count : undefined }] : [])),
    items: arr(o.items).flatMap((it): LibItem[] => (isObj(it) && s(it.id) && s(it.title)
      ? [{
          id: it.id, title: it.title, kind: s(it.kind) ? it.kind : 'other',
          number: typeof it.number === 'number' ? it.number : undefined,
          label: s(it.label) ? it.label : undefined, group: s(it.group) ? it.group : undefined, chapter: s(it.chapter) ? it.chapter : undefined,
          audios: Array.isArray(it.audios) ? (it.audios as AudioChoice[]).filter((a) => isObj(a) && s(a.id) && s(a.src)) : undefined,
          audioMode: it.audioMode === 'parts' || it.audioMode === 'reciters' ? it.audioMode : undefined,
        }]
      : [])),
  }
}

/** حرکات، تطویل و نیم‌فاصله حذف؛ ی/ک و ارقام یکسان → جستجوی «اللهم» ≈ «اَللّٰهُمَّ» */
export function foldArabic(x: string): string {
  return normalizeSearch(x.replace(/[\u064b-\u065f\u0670\u0640\u06d6-\u06ed]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ۀ/g, 'ه'))
}

/** جستجو در عنوان/برچسب؛ همهٔ کلمه‌ها باید باشند. پیش‌تر‌ها (شروع عنوان) جلوترند. */
export function searchItems(items: LibItem[], q: string, limit = 200): LibItem[] {
  const words = foldArabic(q).split(' ').filter(Boolean)
  if (!words.length) return []
  const out: { it: LibItem; score: number }[] = []
  for (const it of items) {
    const t = foldArabic(`${it.title} ${it.label ?? ''} ${it.number ?? ''}`)
    if (!words.every((w) => t.includes(w))) continue
    out.push({ it, score: t.startsWith(words[0]) ? 0 : 1 })
    if (out.length > limit * 4) break
  }
  return out.sort((a, b) => a.score - b.score).slice(0, limit).map((x) => x.it)
}

export const KIND_LABEL: Record<string, string> = { dua: 'دعا', ziyarat: 'زیارت', sermon: 'خطبه', letter: 'نامه', wisdom: 'حکمت', other: 'متن' }

export function itemSubtitle(book: string, it: LibItem): string | undefined {
  if (book === 'nahj') return it.label && it.kind !== 'wisdom' ? it.label : it.group
  if (book === 'sahifa') return it.number ? `دعای ${it.number.toLocaleString('fa-IR')}` : undefined
  return undefined
}

/** آیتم کتابخانه → Prayer مجازی تا AudioPicker/پلیر همان مسیر دعا را استفاده کنند */
export function libraryAsPrayer(it: LibItem): Prayer {
  return { id: `lib-${it.id}`, title: it.title, text: '', audios: it.audios, audioMode: it.audioMode, order: 0, pinned: false, categories: [], addedAt: '' }
}

export const libraryTextPath = (book: string, id: string) => `library/${book}/items/${id}.md`

export function useLibraryBooks() {
  return useQuery({ queryKey: ['lib', 'books'], staleTime: 60 * 60_000, queryFn: async () => parseBooks(await fetchJson(mediaUrl(env.mediaBaseUrl, 'library/books.json'))) })
}

export function useLibraryIndex(book: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['lib', 'index', book], enabled: !!book && enabled, staleTime: 60 * 60_000,
    queryFn: async () => parseIndex(await fetchJson(mediaUrl(env.mediaBaseUrl, `library/${book}/index.json`))),
  })
}

export function useLibraryText(book: string | undefined, id: string | undefined) {
  return useQuery({
    queryKey: ['lib', 'text', book, id], enabled: !!book && !!id, staleTime: 24 * 60 * 60_000,
    queryFn: async () => {
      const res = await fetch(mediaUrl(env.mediaBaseUrl, libraryTextPath(book as string, id as string)))
      if (!res.ok) throw new ApiError('not_found', 'متن پیدا نشد')
      return res.text()
    },
  })
}

/** «ادامهٔ مطالعه» — فقط localStorage (هر خطایی نادیده) */
const RK = 'haram.lib.last'
export interface LastRead { book: string; id: string; title: string }
export function getLastRead(): LastRead | null {
  try {
    const j = JSON.parse(localStorage.getItem(RK) ?? 'null') as unknown
    return isObj(j) && s(j.book) && s(j.id) && s(j.title) ? { book: j.book, id: j.id, title: j.title } : null
  } catch { return null }
}
export function setLastRead(v: LastRead): void { try { localStorage.setItem(RK, JSON.stringify(v)) } catch { /* ignore */ } }

/** فرازی کوتاه از متن: ترجمهٔ فارسی (غیرنقل‌قول) اگر باشد، وگرنه متن عربی؛ بدون نشانه‌گذاری مارک‌داون. */
export function excerpt(md: string, max = 190): string {
  const clean = (l: string) => l.replace(/^>\s?/, '').replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim()
  const lines = md.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && l !== '---')
  const fa = lines.filter((l) => !l.startsWith('>')).map(clean).filter((l) => l.length > 15)
  const src = (fa.length ? fa : lines.map(clean).filter((l) => l.length > 15)).join(' ')
  if (src.length <= max) return src
  const cut = src.slice(0, max)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 40))}…`
}

/** بذر ساعتی: تا یک ساعت ثابت، بعد عوض می‌شود (کارت «حکمت این ساعت») */
export function hourSeed(now = Date.now()): number { return Math.floor(now / 3_600_000) }
export function seeded(seed: number, n: number, salt = 0): number {
  let x = (seed * 2654435761 + salt * 40503) >>> 0
  x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x = (x ^ (x >>> 13)) >>> 0
  return n > 0 ? x % n : 0
}
/** «نکته‌های روز» فقط از نهج‌البلاغه و صحیفهٔ سجادیه (تصمیم مالک، نشست ۱۲) */
export const WISDOM_BOOKS: BookId[] = ['nahj', 'sahifa']

export function useHourlyWisdom() {
  const seed = hourSeed()
  const book = WISDOM_BOOKS[seeded(seed, WISDOM_BOOKS.length)]
  const idx = useLibraryIndex(book)
  // نهج‌البلاغه: حکمت‌ها کوتاه و «نکته‌وار»اند؛ اگر بودند فقط از آن‌ها انتخاب می‌شود (خطبه‌ها بلندند)
  const pool = idx.data ? pickPool(book, idx.data.items) : []
  const item = pool.length ? pool[seeded(seed, pool.length, 7)] : undefined
  const text = useLibraryText(item ? book : undefined, item?.id)
  return { book, item, text: text.data ? excerpt(text.data) : undefined, loading: idx.isPending || (!!item && text.isPending), error: idx.isError || text.isError }
}

/** فهرست نامزدهای «نکتهٔ روز» (خالص؛ قابل تست) */
export function pickPool<T extends { kind?: string }>(book: BookId, items: readonly T[]): readonly T[] {
  if (book !== 'nahj') return items
  const wisdom = items.filter((i) => i.kind === 'wisdom')
  return wisdom.length > 0 ? wisdom : items
}
