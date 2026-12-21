// حکمت‌های کوتاه برای صفحهٔ انتظار (بدون جعل: مستقیم از data/library/nahj/items/hekmat-*.md).
// اجرا: node scripts/gen-wait-quotes.mjs  → src/content/waitQuotes.ts
import { readdir, readFile, writeFile } from 'node:fs/promises'
const dir = 'data/library/nahj/items'
const files = (await readdir(dir)).filter((f) => /^hekmat-\d+\.md$/.test(f)).sort()
const out = []
for (const f of files) {
  const md = await readFile(`${dir}/${f}`, 'utf8')
  const fa = md.split('\n').filter((l) => l.trim() && !l.startsWith('#') && !l.startsWith('>')).join(' ').replace(/\s+/g, ' ').trim()
  const t = fa.replace(/^(?:و )?آن حضرت[^:：]{0,30}فرمود\s*[:：]?\s*/, '').trim()
  if (t.length < 40 || t.length > 150 || /[\[\]{}<>*_`]/.test(t) || !/[.؟!»”]$/.test(t)) continue
  out.push({ t, r: `نهج‌البلاغه، ${md.match(/^# (.+)$/m)?.[1] ?? f}` })
}
const pick = out.filter((_, i) => i % Math.max(1, Math.floor(out.length / 30)) === 0).slice(0, 30)
await writeFile('src/content/waitQuotes.ts', `// تولید خودکار توسط scripts/gen-wait-quotes.mjs؛ دستی ویرایش نکنید.\nexport const WAIT_QUOTES: { t: string; r: string }[] = ${JSON.stringify(pick, null, 2)}\n`)
console.log(`${pick.length} حکمت از ${out.length} نامزد`)
