#!/usr/bin/env node
// همگام‌سازی داده‌ها: هر چه از استودیو (/admin) یا دستی در data/ اضافه/حذف شده یکسان دیده و اعتبارسنجی می‌شود.
//   npm run content:sync            ← اصلاحات امن + گزارش فارسی + ساخت public/content
//   npm run content:sync -- --check ← بدون نوشتن؛ فقط گزارش؛ کد خروج ۱ اگر خطای اعتبارسنجی باشد (برای CI)
//   npm run content:sync -- --watch ← با هر تغییر در data/ دوباره اجرا می‌شود (کنار npm run dev)
//   npm run content:sync -- --prune ← ردیف‌های یتیم meta.json مداحی را هم پاک می‌کند
// اصلاحات امن (فقط در حالت نوشتن): نام لاتین مداح جدید ← فارسی (fa-artists)، پاک‌سازی نگاشت‌های بی‌استفاده نه (دست مالک است).
// هرگز فایل متن (md) یتیم را حذف نمی‌کند؛ فقط گزارش می‌دهد.
import { spawnSync } from 'node:child_process'
import { existsSync, watch } from 'node:fs'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { run as extractArtists } from './extract-madahi-artists.mjs'
import { run as faArtists } from './fa-artists.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const data = (...p) => join(root, 'data', ...p)
const json = async (p, fb) => { try { return JSON.parse(await readFile(p, 'utf8')) } catch (e) { if (e.code === 'ENOENT') return fb; throw e } }
const mdIds = async (dir) => { try { return (await readdir(dir)).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)) } catch { return [] } }

/** @returns {Promise<{ lines: string[], problems: number, fixed: number }>} */
export async function collect({ write = true, prune = false } = {}) {
  const lines = []; let problems = 0; let fixed = 0
  const note = (s) => lines.push(s)

  // ۱) دعاها: md ↔ ردیف
  const content = await json(data('content.json'), {})
  const prayers = content.prayers ?? []
  const pIds = new Set(prayers.map((p) => p.id))
  const pMd = new Set(await mdIds(data('prayers')))
  const orphanMd = [...pMd].filter((i) => !pIds.has(i))
  const noText = prayers.filter((p) => !pMd.has(p.id) && !p.libraryRef && !p.libraryText).map((p) => p.id)
  if (orphanMd.length) { problems += orphanMd.length; note(`⚠ دعا: ${orphanMd.length} فایل متن بدون ردیف در content.json: ${orphanMd.join('، ')}`) }
  if (noText.length) note(`ℹ دعا: ${noText.length} مورد بدون متن (فقط صوت): ${noText.join('، ')}`)

  // ۲) کتابخانه: index ↔ md
  for (const book of ['mafatih', 'nahj', 'sahifa']) {
    const idx = await json(data('library', book, 'index.json'), null)
    if (!idx) continue
    const ids = new Set(idx.items.map((i) => i.id))
    const md = new Set(await mdIds(data('library', book, 'items')))
    const noMd = [...ids].filter((i) => !md.has(i))
    const extra = [...md].filter((i) => !ids.has(i))
    if (noMd.length) { problems += noMd.length; note(`⚠ ${book}: ${noMd.length} ردیف بدون فایل متن (${noMd.slice(0, 5).join('، ')}${noMd.length > 5 ? '…' : ''})`) }
    if (extra.length) { problems += extra.length; note(`⚠ ${book}: ${extra.length} فایل متن بدون ردیف در index.json (${extra.slice(0, 5).join('، ')}${extra.length > 5 ? '…' : ''})`) }
  }

  // ۳) مداحی: meta یتیم، مداح لاتین
  const items = await json(data('madahi', 'items.json'), [])
  const metaP = data('madahi', 'meta.json')
  const meta = await json(metaP, {})
  const ids = new Set(items.map((i) => String(i.id)))
  const stale = Object.keys(meta).filter((i) => !ids.has(i))
  if (stale.length) {
    if (prune && write) {
      for (const i of stale) delete meta[i]
      await writeFile(metaP, `{\n${Object.keys(meta).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b)).map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(meta[k])}`).join(',\n')}\n}\n`)
      fixed += stale.length; note(`✔ مداحی: ${stale.length} ردیف یتیم meta.json پاک شد`)
    } else { problems += stale.length; note(`⚠ مداحی: ${stale.length} ردیف یتیم در meta.json (با --prune پاک می‌شود)`) }
  }
  // نام مداحِ آیتم‌های تازه: از نام فایل ← نگاشت فارسی (رأی عنوان/اسکلت)
  const ex = await extractArtists({ dry: !write })
  if (ex.filled) {
    if (write) { fixed += ex.filled; note(`✔ مداحی: نام مداح ${ex.filled} آیتم تازه از نام فایل استخراج و فارسی شد`) }
    else { problems += ex.filled; note(`⚠ مداحی: ${ex.filled} آیتم بدون نام مداح (بدون --check اجرا کنید)`) }
  }
  const fa = await faArtists({ check: !write })
  if (fa.added.length) {
    if (write) { fixed += fa.added.length; note(`✔ مداحان: ${fa.added.length} نام لاتین جدید فارسی شد (در استودیو ← «مداحان» اصلاح کنید)`) }
    else { problems += fa.added.length; note(`⚠ مداحان: ${fa.added.length} نام لاتین هنوز فارسی نشده (بدون --check اجرا کنید)`) }
    if (fa.guessed.length) note(`  ⚠ حدسی: ${fa.guessed.join('، ')}`)
  }
  const noArtist = items.filter((i) => !(meta[String(i.id)]?.a || i.artist) && !meta[String(i.id)]?.h).length
  note(`ℹ مداحی: ${items.length.toLocaleString('fa-IR')} مورد؛ ${noArtist.toLocaleString('fa-IR')} بدون نام مداح؛ ${Object.values(meta).filter((m) => m.k?.length).length.toLocaleString('fa-IR')} دسته‌دار`)

  // ۴) بنر مناسبت‌ها (نشست ۱۶ هنوز نیست؛ فایل‌های دستی را فقط بشمار)
  if (existsSync(data('banners'))) {
    const occ = (await readdir(data('banners'))).filter((f) => /^occ-.+\.(svg|png|jpe?g|webp)$/.test(f))
    const known = new Set((content.occasions ?? []).map((o) => o.id))
    const bad = occ.filter((f) => !known.has(f.replace(/^occ-/, '').replace(/\.[^.]+$/, '')))
    if (bad.length) { problems += bad.length; note(`⚠ بنر مناسبت بدون مناسبت متناظر: ${bad.join('، ')}`) }
  }
  return { lines, problems, fixed }
}

/** اعتبارسنجی و ساخت (همان build-content). */
function build(check) {
  const r = spawnSync(process.execPath, [join(root, 'scripts', 'build-content.mjs'), ...(check ? ['--check'] : [])], { cwd: root, encoding: 'utf8' })
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
}

async function once(args) {
  const check = args.includes('--check')
  const r = await collect({ write: !check, prune: args.includes('--prune') })
  console.log('— همگام‌سازی داده‌ها —')
  r.lines.forEach((l) => console.log(l))
  const b = build(check)
  console.log(b.out)
  console.log(b.ok ? `✔ تمام: ${r.fixed} اصلاح خودکار، ${r.problems} مورد نیازمند توجه` : '✖ اعتبارسنجی ناموفق (بالا را ببینید)')
  return b.ok
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const ok = await once(args)
  if (args.includes('--watch')) {
    let t = null; let busy = false
    console.log('\n👀 در حال دیدبانی data/ … (Ctrl+C برای خروج)')
    watch(data(), { recursive: true }, (_e, f) => {
      if (busy || (f && /staging|\.tmp|~$/.test(String(f)))) return
      clearTimeout(t)
      t = setTimeout(async () => { busy = true; console.log(`\n↻ تغییر: ${f}`); try { await once(args.filter((a) => a !== '--watch')) } finally { busy = false } }, 600)
    })
  } else if (!ok) process.exit(1)
}
