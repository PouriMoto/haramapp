/** منطق خالص برچسب‌زنی مداحی در استودیو (بدون React/شبکه؛ قابل تست). */
export interface RawMadahi { id: string; title: string; src: string; artist?: string; cover?: string; date?: string }
export interface MetaEntry { a?: string; k?: string[]; t?: string; h?: 1 }
export type MetaMap = Record<string, MetaEntry>
export type Filter = 'todo' | 'tagged' | 'hidden' | 'all'

export const isTagged = (m: MetaEntry | undefined) => !!m?.k?.length
export function matches(f: Filter, m: MetaEntry | undefined): boolean {
  if (f === 'all') return true
  if (f === 'hidden') return !!m?.h
  if (f === 'tagged') return !m?.h && isTagged(m)
  return !m?.h && !isTagged(m)
}

/** ورودی خالی حذف می‌شود تا meta.json کوچک بماند */
export function cleanEntry(e: MetaEntry): MetaEntry | null {
  const out: MetaEntry = {}
  const a = e.a?.trim(); if (a) out.a = a
  const t = e.t?.trim(); if (t) out.t = t
  const k = [...new Set(e.k ?? [])]; if (k.length) out.k = k
  if (e.h) out.h = 1
  return Object.keys(out).length ? out : null
}

export function setEntry(meta: MetaMap, id: string, e: MetaEntry): MetaMap {
  const next = { ...meta }
  const c = cleanEntry(e)
  if (c) next[id] = c
  else delete next[id]
  return next
}

/** هر شناسه یک خط → diff گیت کوچک و خوانا */
export function serializeMeta(meta: MetaMap): string {
  const ids = Object.keys(meta).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b))
  if (ids.length === 0) return '{}\n'
  return `{\n${ids.map((id) => `  ${JSON.stringify(id)}: ${JSON.stringify(meta[id])}`).join(',\n')}\n}\n`
}

export const changedCount = (a: MetaMap, b: MetaMap): number => {
  const ids = new Set([...Object.keys(a), ...Object.keys(b)])
  let n = 0
  for (const id of ids) if (JSON.stringify(a[id] ?? null) !== JSON.stringify(b[id] ?? null)) n++
  return n
}
