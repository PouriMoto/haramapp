// آرشیو مداحی/نوحه: data/madahi/items.json (فهرست خام از music.db) + data/madahi/meta.json (برچسب‌های استودیو) → public/content/madahi.json
// artists.json: { "Alireza Taheri": "علیرضا طاهری" } نگاشت نام مداح (اسکریپت fa-artists.mjs و تب «مداحان» استودیو)
// meta: { "<id>": { "a": "نام مداح", "k": ["muharram"], "t": "عنوان اصلاح‌شده", "h": 1 /* پنهان */ } }
const TITLE_PREFIX = /^(مداحی|نوحه|مداحی و نوحه)\s+/u

export function cleanTitle(t) {
  return String(t).replace(/\s+/g, ' ').replace(TITLE_PREFIX, '').trim()
}

/** @returns {{ out: object, errors: string[], warnings: string[] }} */
/** نام نهایی مداح: meta.a (برچسب دستی) ← نام خام items.json؛ سپس نگاشت artists.json (فارسی‌سازی/تغییر نام سراسری) */
export function resolveArtist(raw, aliases = {}) {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!name) return ''
  return String(aliases[name] ?? name).replace(/\s+/g, ' ').trim()
}

export function buildMadahi(items, meta, { allowedHosts, categoryIds, artistAliases = {} }) {
  const errors = []
  const warnings = []
  const hosts = new Set(allowedHosts)
  const cats = new Set(categoryIds)
  const seen = new Set()
  const rows = []
  let hidden = 0
  let badHost = 0
  if (!Array.isArray(items)) return { out: { items: [] }, errors: ['data/madahi/items.json باید آرایه باشد'], warnings }
  if (meta === null || typeof meta !== 'object' || Array.isArray(meta)) return { out: { items: [] }, errors: ['data/madahi/meta.json باید شیء باشد'], warnings }
  for (const it of items) {
    const id = String(it?.id ?? '')
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(id) || seen.has(id)) { warnings.push(`مداحی: شناسهٔ نامعتبر/تکراری «${id}» نادیده گرفته شد`); continue }
    seen.add(id)
    const m = meta[id] ?? {}
    if (m.h) { hidden++; continue }
    let host = ''
    try { const u = new URL(it.src); host = u.protocol === 'https:' ? u.hostname.toLowerCase() : '' } catch { /* نامعتبر */ }
    if (!host || !hosts.has(host)) { badHost++; continue }
    const k = (Array.isArray(m.k) ? m.k : []).filter((c) => typeof c === 'string' && cats.has(c))
    const title = cleanTitle(m.t || it.title)
    if (!title) continue
    rows.push({ id, t: title, ...(resolveArtist(m.a || it.artist, artistAliases) ? { a: resolveArtist(m.a || it.artist, artistAliases) } : {}), s: it.src, ...(it.cover ? { c: it.cover } : {}), d: it.date ?? '', ...(k.length ? { k } : {}) })
  }
  for (const id of Object.keys(meta)) if (!seen.has(id)) warnings.push(`madahi/meta.json: شناسهٔ «${id}» در items.json نیست`)
  if (badHost) warnings.push(`مداحی: ${badHost} مورد به‌خاطر میزبان خارج از allowedHosts کنار گذاشته شد`)
  rows.sort((a, b) => b.d.localeCompare(a.d) || a.id.localeCompare(b.id))
  return { out: { count: rows.length, hidden, tagged: rows.filter((r) => r.k).length, items: rows }, errors, warnings }
}
