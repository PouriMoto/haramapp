#!/usr/bin/env node
// حکمت‌ها (nahj3-1) و گزیده سخنان مشکل (nahj3-2) را به آیتم‌های جدا می‌شکند: hekmat-001.md … و gharib-001.md …
// idempotent: اگر منبع در data/library/nahj/_source/ باشد از آن می‌خواند. اجرا:  node scripts/split-nahj-wisdom.mjs [--dir data/library/nahj]
import { mkdir, readFile, rename, writeFile, stat, rm, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { splitWisdom, wisdomTitle } from './lib/libraryCore.mjs'

const args = process.argv.slice(2)
const dir = args.includes('--dir') ? args[args.indexOf('--dir') + 1] : 'data/library/nahj'
const SETS = [
  { src: 'nahj3-1', prefix: 'hekmat', title: 'حکمت', group: 'حکمت‌ها' },
  { src: 'nahj3-2', prefix: 'gharib', title: 'سخن مشکل', group: 'گزیده سخنان مشکل' },
]
const exists = (p) => stat(p).then(() => true, () => false)
const idxPath = join(dir, 'index.json')
const idx = JSON.parse(await readFile(idxPath, 'utf8'))
await mkdir(join(dir, '_source'), { recursive: true })

const report = {}
for (const s of SETS) {
  const inItems = join(dir, 'items', `${s.src}.md`)
  const inSrc = join(dir, '_source', `${s.src}.md`)
  const from = (await exists(inSrc)) ? inSrc : (await exists(inItems)) ? inItems : null
  if (!from) { report[s.src] = 'منبع نیست (قبلاً جدا شده؟)'; continue }
  const parts = splitWisdom(await readFile(from, 'utf8'))
  for (const f of await readdir(join(dir, 'items'))) if (f.startsWith(`${s.prefix}-`)) await rm(join(dir, 'items', f))
  idx.items = idx.items.filter((i) => i.id !== s.src && !i.id.startsWith(`${s.prefix}-`))
  const _base = idx.items.length ? Math.max(...idx.items.map((i) => i.number ?? 0)) : 0
  for (const p of parts) {
    const id = `${s.prefix}-${String(p.n).padStart(3, '0')}`
    await writeFile(join(dir, 'items', `${id}.md`), `# ${wisdomTitle(s.title, p.n)}\n\n${p.body}\n`)
    idx.items.push({ id, title: wisdomTitle(s.title, p.n), kind: 'wisdom', number: 3000 + (s.prefix === 'gharib' ? 1000 : 0) + p.n, label: p.snippet, group: s.group })
  }
  if (from === inItems) await rename(inItems, inSrc)
  report[s.src] = `${parts.length} آیتم`
}
idx.items.sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
await writeFile(idxPath, JSON.stringify(idx, null, 1) + '\n')
console.log(report)
