import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { env } from '../config/env'
import { fetchJson } from './hooks'
import { isHttpsUrl, mediaUrl } from './manifest'
import type { Music } from './types'

/** آرشیو مداحی/نوحه (data/madahi → public/content/madahi.json). تنبل بارگذاری می‌شود؛ جزو manifest نیست. */
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const s = (v: unknown): v is string => typeof v === 'string' && v.length > 0

/** ردیف فشردهٔ فایل → همان شکل `Music` تا کارت/ردیف/مداحان/دسته‌ها دوباره استفاده شوند. شناسه با «md» شروع می‌شود (تداخل با نواها نباشد). */
export function parseMadahi(raw: unknown): Music[] {
  if (!isObj(raw) || !Array.isArray(raw.items)) return []
  const out: Music[] = []
  raw.items.forEach((r, i) => {
    if (!isObj(r) || !s(r.id) || !s(r.t) || !s(r.s) || !isHttpsUrl(r.s)) return
    out.push({
      id: `md${r.id}`, title: r.t, artist: s(r.a) ? r.a : '', src: r.s,
      ...(s(r.c) && isHttpsUrl(r.c) ? { cover: r.c } : {}),
      order: i, pinned: false, addedAt: s(r.d) ? r.d : '',
      categories: Array.isArray(r.k) ? r.k.filter((c): c is string => typeof c === 'string') : [],
    })
  })
  return out
}

export function useMadahi() {
  const q = useQuery({
    queryKey: ['madahi'],
    staleTime: 10 * 60_000,
    queryFn: async () => parseMadahi(await fetchJson(mediaUrl(env.mediaBaseUrl, 'madahi.json'))),
  })
  return useMemo(() => ({ ...q, data: q.data }), [q])
}
