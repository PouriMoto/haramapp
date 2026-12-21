// فارسی‌سازی نام مداحان لاتین: node scripts/fa-artists.mjs [--check]
// خروجی: data/madahi/artists.json  { "Alireza Taheri": "علیرضا طاهری", ... }
// - فقط کلیدهای تازه اضافه می‌شود؛ مقداری که مالک در استودیو/دستی اصلاح کرده هرگز بازنویسی نمی‌شود.
// - ابتدا فرهنگ‌نامهٔ نام‌ها؛ برای نام ناشناخته، تبدیل حرف‌به‌حرف تقریبی (و علامت «⚠» در گزارش تا مالک اصلاح کند).
// build-content (madahiCore) این نگاشت را روی نام مداح اعمال می‌کند.
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const file = (n) => join(root, 'data', 'madahi', n)

// نام کوچک و نام خانوادگی/پسوند رایج (کلید: حروف کوچک بدون فاصله)
export const WORDS = {
  alireza: 'علیرضا', mohammadreza: 'محمدرضا', mohammadhossein: 'محمدحسین', mohammad: 'محمد', mahmood: 'محمود', mahmoud: 'محمود',
  hossein: 'حسین', hosein: 'حسین', hassan: 'حسن', hasan: 'حسن', ali: 'علی', reza: 'رضا', mehdi: 'مهدی', mahdi: 'مهدی',
  majid: 'مجید', meysam: 'میثم', hamid: 'حمید', hamed: 'حامد', ehsan: 'احسان', mostafa: 'مصطفی', mojtaba: 'مجتبی',
  sadegh: 'صادق', mehrdad: 'مهرداد', peyman: 'پیمان', amin: 'امین', seyed: 'سید', sayed: 'سید', javad: 'جواد',
  abbas: 'عباس', ahmad: 'احمد', amir: 'امیر', farhad: 'فرهاد', saeed: 'سعید', vahid: 'وحید', yasser: 'یاسر', yaser: 'یاسر',
  taheri: 'طاهری', zaker: 'ذاکر', sotoude: 'ستوده', sotoudeh: 'ستوده', ghadim: 'قدیم', noshevar: 'نوشه‌ور', karimi: 'کریمی',
  bani: 'بنی', fateme: 'فاطمه', fatemeh: 'فاطمه', motiei: 'مطیعی', alimi: 'علیمی', mirdamad: 'میرداماد', lotfi: 'لطفی',
  ataei: 'عطایی', nia: 'نیا', rasooli: 'رسولی', rasouli: 'رسولی', allahyari: 'الله‌یاری', sharifi: 'شریفی',
  poyanfar: 'پویانفر', hemmati: 'همتی', ameli: 'عاملی', ahangaran: 'آهنگران', ebarimi: 'ابراهیمی', ebrahimi: 'ابراهیمی',
  salmen: 'سلمان', alkhaykani: 'الخیکانی', maleki: 'ملکی', rezvani: 'رضوانی', ramezani: 'رمضانی', akbari: 'اکبری', emami: 'امامی',
  mohammadi: 'محمدی', hosseini: 'حسینی', ghasemi: 'قاسمی', raeisi: 'رئیسی', rezaei: 'رضایی', rezaie: 'رضایی', jafari: 'جعفری',
  moghaddam: 'مقدم', mirzaei: 'میرزایی', pirouzi: 'پیروزی', piravi: 'پیروی', talebi: 'طالبی', baghban: 'باغبان',
}
// تبدیل «نام خانوادگی دو تکه‌ای» که باید یکی نوشته شود
const JOIN = { 'ata ei': 'عطایی' }

const LAT = { a: 'ا', b: 'ب', c: 'ک', d: 'د', e: 'ه', f: 'ف', g: 'گ', h: 'ه', i: 'ی', j: 'ج', k: 'ک', l: 'ل', m: 'م', n: 'ن', o: 'و', p: 'پ', q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'و', v: 'و', w: 'و', x: 'کس', y: 'ی', z: 'ز' }
const DI = { kh: 'خ', sh: 'ش', gh: 'ق', ch: 'چ', zh: 'ژ', oo: 'و', ou: 'و', ee: 'ی', aa: 'ا' }
export function roughTranslit(w) {
  const s = w.toLowerCase(); let out = ''
  for (let i = 0; i < s.length; i++) {
    const two = s.slice(i, i + 2)
    if (DI[two]) { out += DI[two]; i++; continue }
    out += LAT[s[i]] ?? s[i]
  }
  return out
}

/** @returns {{ fa: string, exact: boolean }} exact=false یعنی حداقل یک واژه حدسی بود */
export function toFa(name) {
  let exact = true
  const parts = name.trim().split(/\s+/).map((w) => {
    const k = w.toLowerCase().replace(/[^a-z]/g, '')
    if (WORDS[k]) return WORDS[k]
    if (/[آ-ی]/.test(w)) return w
    exact = false
    return roughTranslit(k)
  })
  return { fa: parts.join(' ').replace(/عطا ?یی/g, 'عطایی'), exact }
}

export async function run({ check = false } = {}) {
  const items = JSON.parse(await readFile(file('items.json'), 'utf8'))
  let map = {}
  try { map = JSON.parse(await readFile(file('artists.json'), 'utf8')) } catch (e) { if (e.code !== 'ENOENT') throw e }
  const names = new Set()
  for (const it of items) { const a = String(it.artist ?? '').replace(/\s+/g, ' ').trim(); if (/[A-Za-z]/.test(a)) names.add(a) }
  const added = []; const guessed = []
  for (const n of [...names].sort()) {
    if (map[n]) continue
    const { fa, exact } = toFa(n)
    map[n] = fa; added.push(`${n} ← ${fa}`); if (!exact) guessed.push(n)
  }
  if (!check) await writeFile(file('artists.json'), JSON.stringify(map, null, 2) + '\n')
  return { total: Object.keys(map).length, added, guessed }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = await run({ check: process.argv.includes('--check') })
  console.log(`مداحان لاتین: ${r.total} نگاشت؛ ${r.added.length} مورد تازه`)
  r.added.forEach((l) => console.log('  +', l))
  if (r.guessed.length) console.log(`⚠ ${r.guessed.length} نام حدسی (در استودیو → مداحان اصلاح کنید):`, r.guessed.join('، '))
  if (process.argv.includes('--check') && r.added.length) process.exit(1)
}
