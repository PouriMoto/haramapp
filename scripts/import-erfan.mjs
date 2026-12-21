#!/usr/bin/env node
// واردکنندهٔ یک‌باره/تکرارپذیر: خروجی استخراج erfan.ir (mafatih / sahifa / nahj) → data/library/ + ادغام مناسبت‌ها در data/content.json
// مصرف:  node scripts/import-erfan.mjs --from <پوشهٔ erfan.ir> [--to data] [--dry]
// قواعد: صوت‌ها فقط از میزبان‌های مجاز؛ متن عربی دست‌نخورده؛ عنوان‌ها نرمال می‌شوند؛ مناسبت‌های میلادیِ ۲۰۲۶ وارد نمی‌شوند (گزارش می‌شود).
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { MAFATIH_PARTS, applyToc, audioMode, classifyMafatih, cleanTitle, normalizeAudios } from './lib/libraryCore.mjs'

const args = process.argv.slice(2)
const arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d)
const from = arg('--from')
const to = arg('--to', 'data')
const dry = args.includes('--dry')
const tocFile = arg('--toc', join(to, 'library', 'mafatih', 'toc.json')) // خروجی scripts/fetch-erfan-toc.mjs (اختیاری)
if (!from) { console.error('استفاده: node scripts/import-erfan.mjs --from <پوشهٔ erfan.ir> [--to data] [--dry]'); process.exit(2) }

const readJson = async (p) => JSON.parse(await readFile(p, 'utf8'))

export const BOOKS = [
  { id: 'mafatih', title: 'مفاتیح الجنان', subtitle: 'ادعیه، زیارات و اعمال؛ ترجمهٔ حسین انصاریان', color: 'teal', icon: 'book', order: 1 },
  { id: 'sahifa', title: 'صحیفهٔ سجادیه', subtitle: '۵۴ دعای امام سجاد (ع)', color: 'gold', icon: 'heart', order: 2 },
  { id: 'nahj', title: 'نهج‌البلاغه', subtitle: 'خطبه‌ها و نامه‌های امام علی (ع)', color: 'indigo', icon: 'scroll', order: 3 },
]

// مناسبت‌های واردشده: شناسهٔ منبع → شناسهٔ پروژه (اگر معادل موجود دارد)
const OCC_ALIAS = {
  'occ-qadr': 'qadr', 'occ-ramadan': 'ramadan', 'occ-muharram': 'muharram', 'occ-fatemiyeh': 'fatemiyeh', 'occ-arbaeen': 'arbaeen',
  'occ-imam-reza-death': 'reza-martyr', 'occ-imam-reza-birth': 'reza-birth', 'occ-fatemeh-birth': 'mother-day',
}
const report = { books: {}, occasionsAdded: [], occasionsSkipped: [], categoriesAdded: [], warnings: [] }

const content = await readJson(join(to, 'content.json'))
const allowedHosts = content.allowedHosts ?? []
const srcOcc = await readJson(join(from, 'occasions.json'))
const srcCats = new Map((await readJson(join(from, 'categories.json'))).map((c) => [c.id, c]))

// ---------- مناسبت‌ها ----------
const haveOcc = new Set(content.occasions.map((o) => o.id))
const occMap = new Map() // شناسهٔ منبع → شناسهٔ نهایی
const newOcc = []
for (const o of srcOcc) {
  if (OCC_ALIAS[o.id]) { occMap.set(o.id, OCC_ALIAS[o.id]); continue }
  if (!o.hijri) { report.occasionsSkipped.push(`${o.id} «${o.title}» (فقط بازهٔ میلادی ۲۰۲۶؛ سالانه تکرار نمی‌شود)`); continue }
  const id = o.id.replace(/^occ-/, '')
  if (haveOcc.has(id)) { occMap.set(o.id, id); continue }
  occMap.set(o.id, id)
  newOcc.push({ ...o, id })
  report.occasionsAdded.push(id)
}
const catIds = new Set(content.categories.map((c) => c.id))
const needCats = new Set(newOcc.map((o) => o.category).filter(Boolean))
for (const c of needCats) {
  if (catIds.has(c)) continue
  const s = srcCats.get(c)
  if (!s) { report.warnings.push(`دستهٔ ${c} در categories.json منبع نیست`); continue }
  report.categoriesAdded.push(c)
}

// ---------- کتاب‌ها ----------
const out = {}
const extra = {}
for (const b of BOOKS) {
  const idx = (await readJson(join(from, b.id, 'index.json'))).items
  const reg = new Map((await readJson(join(from, b.id, 'registry.json'))).items.map((x) => [x.id, x]))
  const items = []
  let audioItems = 0, audioTotal = 0, dropped = 0
  for (const it of idx.sort((x, y) => x.number - y.number || x.id.localeCompare(y.id))) {
    const r = reg.get(it.id)
    const a = normalizeAudios(r?.audio ?? [], allowedHosts)
    dropped += a.dropped
    if (a.audios.length) { audioItems++; audioTotal += a.audios.length }
    const occ = [...new Set((it.occasions ?? []).map((x) => occMap.get(x)).filter(Boolean))]
    const kind = it.kind
    const base = { id: it.id, title: cleanTitle(it.title, b.id), kind, number: it.number }
    const entry = {
      ...base,
      ...(b.id === 'nahj' && r?.sectionLabel ? { label: cleanTitle(r.sectionLabel, b.id) } : {}),
      ...(b.id === 'mafatih' ? classifyMafatih(base) : {}),
      ...(occ.length ? { occasions: occ } : {}),
      ...(a.audios.length ? { audios: a.audios, ...(audioMode(a.audios) ? { audioMode: audioMode(a.audios) } : {}) } : {}),
    }
    items.push(entry)
  }
  out[b.id] = items
  if (b.id === 'mafatih') {
    let toc = null
    try { toc = await readJson(tocFile) } catch {
      // toc.json نیست ولی index.json قبلی فصل دارد (مثلاً از نسخهٔ مالک) ⇒ از آن بازسازی کن تا فصل‌ها گم نشود
      try {
        const old = (await readJson(join(to, 'library', 'mafatih', 'index.json'))).items.filter((x) => x.chapter)
        if (old.length) { toc = { chapters: {} }; for (const x of old) (toc.chapters[x.chapter.slice(1)] ??= []).push(x.id); report.warnings.push('فصل‌ها از index.json قبلی بازسازی شد (toc.json نبود)') }
      } catch { /* بدون index قبلی */ }
    }
    if (!toc) { report.warnings.push('toc.json مفاتیح نیست؛ فصل‌بندی رسمی (باب‌ها) اعمال نشد. scripts/fetch-erfan-toc.mjs را اجرا کنید') }
    if (toc) {
      const r = applyToc(items, toc)
      out[b.id] = r.items
      extra[b.id] = { parts: MAFATIH_PARTS, chapters: r.chapters }
      report.toc = { chapters: r.chapters.map((c) => `${c.id}:${c.count}`), orphans: r.orphans.length, unknown: r.unknown.length }
      if (r.orphans.length) report.warnings.push(`${r.orphans.length} آیتم مفاتیح در هیچ فصلی نیست (مثلاً ${r.orphans.slice(0, 5).join('، ')})`)
    }
  }
  report.books[b.id] = { items: items.length, withAudio: audioItems, audios: audioTotal, droppedAudios: dropped }
}

// ---------- نوشتن ----------
if (!dry) {
  const tocBackup = await readFile(tocFile, 'utf8').catch(() => null) // rm پایین toc.json را هم پاک می‌کند
  await rm(join(to, 'library'), { recursive: true, force: true })
  for (const b of BOOKS) {
    await mkdir(join(to, 'library', b.id, 'items'), { recursive: true })
    await writeFile(join(to, 'library', b.id, 'index.json'), JSON.stringify({ source: 'erfan.ir', ...(extra[b.id] ?? {}), items: out[b.id] }, null, 1) + '\n')
    for (const f of await readdir(join(from, b.id, 'items'))) await copyFile(join(from, b.id, 'items', f), join(to, 'library', b.id, 'items', f))
  }
  if (tocBackup) await writeFile(join(to, 'library', 'mafatih', 'toc.json'), tocBackup)
  await writeFile(join(to, 'library', 'books.json'), JSON.stringify({ books: BOOKS }, null, 2) + '\n')
  // حکمت‌های نهج را به آیتم‌های جدا بشکن (hekmat-001…، gharib-001…)
  execFileSync(process.execPath, [new URL('./split-nahj-wisdom.mjs', import.meta.url).pathname, '--dir', join(to, 'library', 'nahj')], { stdio: 'inherit' })
  // content.json: مناسبت‌ها و دسته‌های جدید (دادهٔ موجود مالک دست نمی‌خورد)
  for (const c of report.categoriesAdded) content.categories.splice(content.categories.length - 1, 0, { id: c, title: srcCats.get(c).title, order: 10 + content.categories.length })
  content.occasions.push(...newOcc)
  await writeFile(join(to, 'content.json'), JSON.stringify(content, null, 2) + '\n')
}
console.log(JSON.stringify(report, null, 2))
