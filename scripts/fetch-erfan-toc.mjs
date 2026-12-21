#!/usr/bin/env node
// فهرست رسمی مفاتیح را از صفحه‌های /farsi/mafatih/index/1 تا 11 می‌گیرد و data/library/mafatih/toc.json می‌سازد.
// ⚠ روی کامپیوتر خودتان اجرا کنید (محیط AI به erfan.ir دسترسی ندارد).
//   node scripts/fetch-erfan-toc.mjs                 ← از اینترنت
//   node scripts/fetch-erfan-toc.mjs --html-dir pages ← از فایل‌های ذخیره‌شده (index1.html … index11.html)
// بعد:  node scripts/import-erfan.mjs --from <پوشهٔ erfan.ir>   (toc.json خودکار خوانده می‌شود)
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { MAFATIH_CHAPTERS, parseTocHtml } from './lib/libraryCore.mjs'

const args = process.argv.slice(2)
const arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d)
const htmlDir = arg('--html-dir')
const out = arg('--out', 'data/library/mafatih/toc.json')
const base = 'https://erfan.ir/farsi/mafatih/index/'

async function page(i) {
  if (htmlDir) return readFile(join(htmlDir, `index${i}.html`), 'utf8')
  const res = await fetch(`${base}${i}`, { headers: { 'user-agent': 'Mozilla/5.0 haramapp-toc' } })
  if (!res.ok) throw new Error(`index/${i}: HTTP ${res.status}`)
  return res.text()
}

const chapters = {}
for (const c of MAFATIH_CHAPTERS) {
  const ids = parseTocHtml(await page(c.index))
  chapters[String(c.index)] = ids
  console.log(`index/${c.index} «${c.title}»: ${ids.length} آیتم${ids.length === 0 ? '  ⚠ خالی — ساختار HTML یا صفحه‌بندی را بررسی کنید' : ''}`)
}
const total = new Set(Object.values(chapters).flat()).size
console.log(`مجموع یکتا: ${total} (در data/library معمولاً ۹۹۴ است)`)
await mkdir(dirname(out), { recursive: true })
await writeFile(out, JSON.stringify({ source: 'erfan.ir', fetchedAt: new Date().toISOString(), chapters }, null, 1) + '\n')
console.log(`✔ ${out}`)
