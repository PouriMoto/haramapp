#!/usr/bin/env node
// استخراج خودکار نام مداح از آرشیو مداحی (بدون مدل سنگین؛ قاعده‌محور و قابل‌بازبینی).
//   node scripts/extract-madahi-artists.mjs            ← items.json (فیلد artist خالی) + artists.json را پر می‌کند
//   node scripts/extract-madahi-artists.mjs --dry      ← فقط گزارش
// روش: نام لاتین از نام فایل «Name - Title.mp3» ← نام فارسی از «رأی‌گیری n‑gram» ابتدا/انتهای عنوان‌های همان مداح
// (نام مداح در عنوان‌ها همیشه همان‌جا تکرار می‌شود)؛ برای مداح‌های کم‌آیتم: تطبیق «اسکلت صامت» با آوانویسی لاتین؛
// در نهایت آوانویسی حدسی (با برچسب ⚠). هرگز مقداری را که مالک در artists.json گذاشته بازنویسی نمی‌کند.
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { roughTranslit, toFa } from './fa-artists.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const F = (n) => join(root, 'data', 'madahi', n)

export const PREFIX = /^(مداحی و نوحه|مداحی|نوحه|مولودی|مناجات|سرود|شور|واحد|زمینه|روضه|دعای|مدح)\s+/u
export const norm = (s) => String(s).replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[\u200c\-_،,.:؛!؟?()«»"]/g, ' ').replace(/\s+/g, ' ').trim()
export const tokens = (title) => norm(title).replace(PREFIX, '').split(' ').filter(Boolean)

/** نام لاتین از «Name - Title … .mp3» */
export function latinFromSrc(src) {
  let f = ''
  try { f = decodeURIComponent(String(src).split('/').pop() ?? '') } catch { f = String(src).split('/').pop() ?? '' }
  const m = /^(.+?)\s+-\s+/.exec(f)
  // «A And B» / «A Ft B» / «A & B»: مداح اصلی = اولی
  const n = m?.[1]?.split(/\s+(?:And|Ft\.?|Feat\.?|&)\s+/i)[0].replace(/\s+/g, ' ').trim()
  return n && /^[A-Za-z][A-Za-z .'-]+$/.test(n) && !/^unknown/i.test(n) ? n : ''
}
export const latinKey = (n) => n.toLowerCase().replace(/[^a-z]/g, '')

const DROP = /[اوءعئؤأآۀهی]/g
const SK = { ث: 'س', ص: 'س', ذ: 'ز', ض: 'ز', ظ: 'ز', ط: 'ت', غ: 'ق', ک: 'ک', گ: 'ک', چ: 'ج', ژ: 'ج', ح: '' }
export const skeleton = (s) => norm(s).replace(/ /g, '').replace(DROP, '').replace(/[ثصذضظطغگچژح]/g, (c) => SK[c] ?? c)
export function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}

function ngrams(toks, sizes) {
  const out = []
  for (const n of sizes) {
    if (toks.length > n) { out.push({ g: toks.slice(0, n).join(' '), pos: 'start' }); out.push({ g: toks.slice(-n).join(' '), pos: 'end' }) }
    else if (toks.length === n) out.push({ g: toks.join(' '), pos: 'all' })
  }
  return out
}

/** @param {string[]} titles عنوان‌های همهٔ آیتم‌های یک مداح  @param {string} latin */
export function persianName(titles, latin) {
  const k = Math.max(1, latin.split(/\s+/).length)
  const sizes = [...new Set([k - 1, k, k + 1, k + 2].filter((n) => n >= 1 && n <= 5))]
  const votes = new Map()
  for (const t of titles) {
    const seen = new Set()
    for (const { g } of ngrams(tokens(t), sizes)) if (!seen.has(g)) { seen.add(g); votes.set(g, (votes.get(g) ?? 0) + 1) }
  }
  // ۱) رأی: n‑gram مشترک بین بیشتر عنوان‌ها
  const need = Math.max(2, Math.ceil(titles.length * 0.4))
  const strong = [...votes].filter(([, v]) => v >= need).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
  if (strong.length && titles.length >= 3) {
    // بلندترین n‑gram با رأی نزدیک به بیشینه (نام کامل نه فقط «محمود»)
    const top = strong[0][1]
    const best = strong.filter(([, v]) => v >= top * 0.8).sort((a, b) => b[0].split(' ').length - a[0].split(' ').length || b[1] - a[1])[0]
    return { fa: best[0], how: 'vote' }
  }
  // ۲) تطبیق اسکلت صامت با آوانویسی لاتین
  const sk = skeleton(roughTranslit(latin.replace(/\s+/g, '')))
  let best = null
  for (const [g] of votes) {
    const s = skeleton(g)
    if (s.length < 3) continue
    const d = lev(sk, s)
    if (d <= Math.max(1, Math.floor(sk.length / 4)) && (!best || d < best.d || (d === best.d && g.split(' ').length < best.g.split(' ').length))) best = { g, d }
  }
  if (best) return { fa: best.g.replace(/\b(\S+) \1\b/g, '$1'), how: 'skeleton' }
  return { fa: toFa(latin).fa, how: 'guess' }
}

export async function run({ dry = false } = {}) {
  const items = JSON.parse(await readFile(F('items.json'), 'utf8'))
  let map = {}
  try { map = JSON.parse(await readFile(F('artists.json'), 'utf8')) } catch (e) { if (e.code !== 'ENOENT') throw e }
  const groups = new Map() // latinKey → { forms:Map, titles:[] }
  let filled = 0
  for (const it of items) {
    const lat = String(it.artist ?? '').trim() && /[A-Za-z]/.test(it.artist) ? it.artist.trim() : latinFromSrc(it.src)
    if (!lat) continue
    if (!it.artist) { if (!dry) it.artist = lat; filled++ }
    const g = groups.get(latinKey(lat)) ?? { forms: new Map(), titles: [] }
    g.forms.set(lat, (g.forms.get(lat) ?? 0) + 1); g.titles.push(it.title); groups.set(latinKey(lat), g)
  }
  const report = []
  for (const g of groups.values()) {
    const main = [...g.forms].sort((a, b) => b[1] - a[1])[0][0]
    const r = persianName(g.titles, main)
    for (const form of g.forms.keys()) if (!map[form]) { map[form] = r.fa; report.push({ latin: form, ...r, n: g.titles.length }) }
  }
  if (!dry) {
    await writeFile(F('items.json'), JSON.stringify(items) + '\n')
    const keys = Object.keys(map).sort((a, b) => a.localeCompare(b, 'en'))
    await writeFile(F('artists.json'), `{\n${keys.map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(map[k])}`).join(',\n')}\n}\n`)
  }
  return { filled, groups: groups.size, report }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = await run({ dry: process.argv.includes('--dry') })
  const by = (h) => r.report.filter((x) => x.how === h)
  console.log(`نام مداح برای ${r.filled} آیتم از نام فایل پر شد؛ ${r.groups} مداح یکتا؛ ${r.report.length} نگاشت تازه`)
  console.log(`  رأی عنوان: ${by('vote').length} · اسکلت: ${by('skeleton').length} · ⚠ حدسی: ${by('guess').length}`)
  if (process.argv.includes('--verbose')) r.report.forEach((x) => console.log(`${x.how.padEnd(8)} ${String(x.n).padStart(3)}  ${x.latin} ← ${x.fa}`))
}
