#!/usr/bin/env node
// پیشنهاد اتصال متن‌های کتابخانه به مناسبت‌های «جهاد و مقاومت» با کلیدواژهٔ عنوان.
//   node scripts/suggest-topics.mjs            → فقط گزارش (data/staging/jihad-suggestions.json)
//   node scripts/suggest-topics.mjs --apply    → افزودن occasions به data/library/*/index.json (بعد npm run content)
// پس از --apply حتماً فهرست را مرور کنید؛ تطبیق کلیدواژه‌ای قطعی نیست.
import { readFile, writeFile, mkdir } from 'node:fs/promises'

const OCC = ['iran-israel-war', 'iran-attacked', 'khamenei-martyrdom']
const KEYS = ['جهاد', 'مجاهد', 'جنگ', 'رزم', 'پیکار', 'کارزار', 'دشمن', 'لشکر', 'سپاه', 'مرزبان', 'مرزدار', 'شهید', 'شهادت', 'مقاومت', 'دفاع', 'سربازان', 'ستمگر', 'ستم‌ستیز']
const apply = process.argv.includes('--apply')
const out = {}
for (const book of ['mafatih', 'nahj', 'sahifa']) {
  const p = `data/library/${book}/index.json`
  const idx = JSON.parse(await readFile(p, 'utf8'))
  const hits = []
  for (const it of idx.items) {
    const k = KEYS.filter((w) => it.title.includes(w))
    if (k.length) { hits.push({ id: it.id, title: it.title, keys: k }); if (apply) it.occasions = [...new Set([...(it.occasions ?? []), ...OCC])] }
  }
  out[book] = hits
  if (apply) await writeFile(p, JSON.stringify(idx, null, 2) + '\n')
}
await mkdir('data/staging', { recursive: true })
await writeFile('data/staging/jihad-suggestions.json', JSON.stringify(out, null, 2) + '\n')
for (const [b, h] of Object.entries(out)) console.log(`${b}: ${h.length} پیشنهاد`)
console.log(apply ? '✔ اعمال شد؛ npm run content را اجرا کنید' : 'گزارش نوشته شد: data/staging/jihad-suggestions.json')
