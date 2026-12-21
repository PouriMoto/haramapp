import { normalizeSearch } from '../lib/text'
import type { Music } from './types'

export interface Artist {
  /** کلید یکتا = نامِ نرمال‌شده (ی/ک، فاصله) */
  id: string
  /** پرتکرارترین شکل نوشتاریِ نام */
  name: string
  count: number
  /** کاور جدیدترین نوای او که تصویر دارد (در صورت نبود: بدون تصویر، آواتار حرفی) */
  image?: string
}

export const artistKey = (name: string): string => normalizeSearch(name)

/** مداحان از روی فیلد `artist` نواها؛ بیشترین نوا اول، بعد الفبا. نام خالی نادیده گرفته می‌شود. */
export function buildArtists(music: readonly Music[], resolve: (p: string) => string = (p) => p): Artist[] {
  const by = new Map<string, { forms: Map<string, number>; items: Music[] }>()
  for (const m of music) {
    const raw = m.artist?.replace(/\s+/g, ' ').trim()
    if (!raw) continue
    const k = artistKey(raw)
    const e = by.get(k) ?? { forms: new Map<string, number>(), items: [] as Music[] }
    e.forms.set(raw, (e.forms.get(raw) ?? 0) + 1)
    e.items.push(m)
    by.set(k, e)
  }
  const out: Artist[] = []
  for (const [id, e] of by) {
    const name = [...e.forms.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fa'))[0][0]
    const newest = [...e.items].filter((m) => m.cover).sort((a, b) => b.addedAt.localeCompare(a.addedAt) || a.order - b.order)[0]
    out.push({ id, name, count: e.items.length, ...(newest?.cover ? { image: resolve(newest.cover) } : {}) })
  }
  return out.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fa'))
}

export function musicOfArtist(music: readonly Music[], id: string): Music[] {
  return music.filter((m) => m.artist && artistKey(m.artist) === id)
}
