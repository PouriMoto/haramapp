#!/usr/bin/env node
// ثبت خودکار کارهای مالک در data/ops/log.json
//   npm run ops:verify            ← content:sync --check، lint، test، build را پشت‌سرهم اجرا و نتیجه را (✔/✖) در لاگ می‌نویسد
//   npm run ops:note -- "متن"     ← یادداشت آزاد
// لاگ را در تب «گزارش» استودیو (تاریخ‌دار، قابل دانلود) می‌بینید؛ فایل را همراه تغییرات commit کنید.
import { spawnSync } from 'node:child_process'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const LOG = join(root, 'data', 'ops', 'log.json')
const MAX = 600

export async function append(entries) {
  let doc = { entries: [] }
  try { doc = JSON.parse(await readFile(LOG, 'utf8')) } catch (e) { if (e.code !== 'ENOENT') throw e }
  if (!Array.isArray(doc.entries)) doc.entries = []
  doc.entries.push(...entries.map((e) => ({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, t: new Date().toISOString(), ...e })))
  await mkdir(dirname(LOG), { recursive: true })
  await writeFile(LOG, `${JSON.stringify({ entries: doc.entries.slice(-MAX) }, null, 1)}\n`)
}

const STEPS = [
  ['sync', ['run', 'content:sync', '--', '--check']],
  ['lint', ['run', 'lint']],
  ['test', ['test']],
  ['build', ['run', 'build']],
]

export async function verify() {
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  const t0 = Date.now(); const parts = []; let failed = ''
  for (const [name, args] of STEPS) {
    const t = Date.now()
    process.stdout.write(`▶ ${name} … `)
    const r = spawnSync('npm', args, { cwd: root, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 64 * 1024 * 1024 })
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
    const sec = Math.round((Date.now() - t) / 1000)
    if (r.status === 0) {
      const tests = name === 'test' ? /Tests\s+(\d+) passed/.exec(out)?.[1] : null
      parts.push(`${name}✔${tests ? `(${tests})` : ''}`); console.log(`✔ ${sec}s${tests ? ` — ${tests} تست` : ''}`)
    } else {
      parts.push(`${name}✖`); console.log(`✖ ${sec}s`); console.log(out.split('\n').slice(-25).join('\n'))
      failed = `${name}: ${out.trim().split('\n').slice(-6).join(' | ').slice(0, 600)}`; break
    }
  }
  const total = Math.round((Date.now() - t0) / 1000)
  await append([{ kind: 'verify', stepId: 'pc-verify', status: failed ? 'fail' : 'ok', title: `ops:verify v${pkg.version}`, note: `${parts.join(' ')} · ${total}s${failed ? ` · ${failed}` : ''}` }])
  console.log(failed ? '\n✖ ناموفق؛ ثبت شد. خروجی بالا را برای Claude بفرستید.' : '\n✔ همه چیز سبز؛ در data/ops/log.json ثبت شد.')
  return !failed
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2)
  if (cmd === 'verify') process.exit((await verify()) ? 0 : 1)
  else if (cmd === 'note' && rest.length) { await append([{ kind: 'note', title: rest.join(' ') }]); console.log('✔ یادداشت ثبت شد') }
  else { console.log('استفاده: node scripts/ops-run.mjs verify | note "متن"'); process.exit(2) }
}
