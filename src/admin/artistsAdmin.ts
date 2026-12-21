/** منطق خالص «مداحان» در استودیو: فهرست با شمار و تغییر نام سراسری (ادغام اگر نام مقصد موجود باشد). */
import { resolveArtist } from '../../scripts/lib/madahiCore.mjs'
import type { MetaMap, RawMadahi } from './madahiMeta'

export type AliasMap = Record<string, string>
export interface ArtistRow { name: string; count: number; raws: string[] }

const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()

/** نام نهایی هر مورد = meta.a ← نام خام ← نگاشت (همان منطق build) */
export function finalArtist(it: RawMadahi, meta: MetaMap, aliases: AliasMap): string {
  return resolveArtist(meta[it.id]?.a || it.artist, aliases)
}

export function listArtists(items: readonly RawMadahi[], meta: MetaMap, aliases: AliasMap): ArtistRow[] {
  const by = new Map<string, { count: number; raws: Set<string> }>()
  for (const it of items) {
    if (meta[it.id]?.h) continue
    const name = finalArtist(it, meta, aliases)
    if (!name) continue
    const e = by.get(name) ?? { count: 0, raws: new Set<string>() }
    e.count++
    const raw = clean(meta[it.id]?.a || it.artist)
    if (raw) e.raws.add(raw)
    by.set(name, e)
  }
  return [...by].map(([name, e]) => ({ name, count: e.count, raws: [...e.raws] })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fa'))
}

/** همهٔ مواردی که اکنون «from» نشان داده می‌شوند، از این پس «to». meta دست نمی‌خورد (نگاشت کافی است). */
export function renameArtist(aliases: AliasMap, rows: readonly ArtistRow[], from: string, to: string): AliasMap {
  const target = clean(to)
  if (!target || target === from) return aliases
  const next = { ...aliases }
  const row = rows.find((r) => r.name === from)
  for (const raw of row?.raws ?? []) next[raw] = target
  next[from] = target
  // زنجیره نشود: هر کلیدی که به «from» اشاره می‌کرد به مقصد جدید برود
  for (const [k, v] of Object.entries(next)) if (v === from) next[k] = target
  delete next[target] // نام مقصد به خودش نگاشت نشود
  return next
}

export function serializeAliases(a: AliasMap): string {
  const keys = Object.keys(a).sort((x, y) => x.localeCompare(y, 'en'))
  return keys.length ? `{\n${keys.map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(a[k])}`).join(',\n')}\n}\n` : '{}\n'
}
