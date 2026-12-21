// هستهٔ خالص «کتابخانه» (مفاتیح/صحیفه/نهج): نرمال‌سازی عنوان، صوت‌های چندگانه، گروه‌بندی مفاتیح، اعتبارسنجی index.
// بدون node:fs تا هم build و هم تست و هم داشبورد بتوانند استفاده کنند.
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/
export const KINDS = ['dua', 'ziyarat', 'sermon', 'letter', 'wisdom', 'other']

/** فقط عنوان (نه متن عربی): ي/ك/ى عربی → فارسی، فاصله‌ها، پرانتز و «ترجمه ...» صحیفه */
export function cleanTitle(t, book) {
  let s = String(t ?? '').replace(/ي/g, 'ی').replace(/ى/g, 'ی').replace(/ك/g, 'ک').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()
  if (book === 'sahifa') s = s.replace(/^\(\s*(.*?)\s*\)\s*ترجمه.*$/, '$1')
  return s
}

/** صوت‌های یک آیتم → [{id,label,reciter?,src,default?}]؛ پیش‌فرض اول؛ لینک غیرمجاز/تکراری حذف */
export function normalizeAudios(list, allowedHosts) {
  const seen = new Set()
  const audios = []
  let dropped = 0
  const ok = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && allowedHosts.some((h) => x.hostname === h || x.hostname.endsWith(`.${h}`)) } catch { return false } }
  for (const a of Array.isArray(list) ? list : []) {
    const src = a?.url ?? a?.src
    if (!src || seen.has(src) || !ok(src)) { dropped++; continue }
    seen.add(src)
    const raw = String(a.label ?? a.reciter ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim() // متن عربی را تغییر نمی‌دهیم
    const m = raw.match(/^(.*\S)\s+-\s+([^-]+)$/) // «بخش - قاری»
    audios.push({
      id: `a${audios.length + 1}`,
      label: raw || `صوت ${audios.length + 1}`,
      ...(m ? { part: m[1], reciter: m[2].trim() } : {}),
      src,
      ...(a.isDefault || a.default ? { default: true } : {}),
    })
  }
  audios.sort((x, y) => Number(!!y.default) - Number(!!x.default) || x.id.localeCompare(y.id, 'en', { numeric: true }))
  audios.forEach((a, i) => { a.id = `a${i + 1}` })
  return { audios, dropped }
}

/**
 * «parts» = صوت‌ها بخش‌های پشت‌سرهم یک دعا هستند (برچسب = آغاز عبارت عربی با اعراب)؛ «reciters» = قاری‌های مختلف همان متن.
 * فقط برای ≥۲ صوت معنا دارد؛ در غیر این صورت undefined.
 */
export function audioMode(audios) {
  if (!Array.isArray(audios) || audios.length < 2) return undefined
  const arabic = audios.filter((a) => a.part || /[\u064B-\u0652]/.test(a.label ?? '')).length
  return arabic * 2 > audios.length ? 'parts' : 'reciters'
}

const idList = (a) => a.map((x) => x.src)

/**
 * مرجع کتابخانه برای دعاهای content.json: prayer.libraryRef = شناسهٔ آیتم (مثل mafatih273).
 * صوت‌های خودِ دعا اول می‌آیند (انتخاب مالک)، بعد صوت‌های کتابخانه بدون تکرار؛ پیش‌فرض = prayer.audio یا پیش‌فرض کتابخانه.
 * libraryText:true ⇒ متن از کتابخانه خوانده می‌شود (وگرنه متن خودِ دعا می‌ماند).
 */
export function resolveLibraryRefs(prayers, indexes) {
  const errors = []
  const find = (ref) => {
    for (const [book, idx] of Object.entries(indexes)) {
      const it = (idx.items ?? []).find((x) => x.id === ref)
      if (it) return { book, it }
    }
    return null
  }
  for (const p of prayers) {
    if (!p.libraryRef) continue
    const hit = find(p.libraryRef)
    if (!hit) { errors.push(`دعای «${p.title}»: libraryRef «${p.libraryRef}» در کتابخانه پیدا نشد`); continue }
    const own = p.audios ?? []
    const lib = hit.it.audios ?? []
    const seen = new Set(idList(own))
    const merged = [...own, ...lib.filter((a) => !seen.has(a.src))]
    const def = p.audio ?? lib.find((a) => a.default)?.src ?? merged[0]?.src
    const audios = merged.map((a, i) => ({ ...a, id: `a${i + 1}`, ...(a.src === def ? { default: true } : { default: undefined }) }))
      .map((a) => (a.default ? a : (({ default: _d, ...r }) => r)(a)))
      .sort((x, y) => Number(!!y.default) - Number(!!x.default))
      .map((a, i) => ({ ...a, id: `a${i + 1}` }))
    if (audios.length) { p.audios = audios; p.audio = def }
    const mode = audioMode(audios)
    if (mode) p.audioMode = mode
    if (p.libraryText) p.text = `library/${hit.book}/items/${hit.it.id}.md`
  }
  return { errors }
}

const MONTHS = [
  ['محرم', 'muharram'], ['صفر', 'safar'], ['ربیع الاول', 'rabi1'], ['ربیع الثانی', 'rabi2'], ['جمادی الاول', 'jumada1'], ['جمادی الثانی', 'jumada2'],
  ['رجب', 'rajab'], ['شعبان', 'shaban'], ['رمضان', 'ramadan'], ['شوال', 'shawwal'], ['ذی القعده', 'dhuqada'], ['ذی الحجه', 'dhuhijja'],
]
const norm = (s) => s.replace(/[\u200c\u200f]/g, ' ').replace(/\s+/g, ' ')

/**
 * گروه کاربرپسند برای فهرست مفاتیح (حدسِ ساده از عنوان/نوع؛ مالک می‌تواند در index.json اصلاح کند).
 * خروجی: { group, month? } — group یکی از GROUPS.
 */
export const MAFATIH_GROUPS = [
  { id: 'after-prayer', title: 'تعقیبات نماز', emoji: '🤲' },
  { id: 'daily', title: 'روزهای هفته و شبانه‌روز', emoji: '🌅' },
  { id: 'month', title: 'ماه‌های قمری', emoji: '🌙' },
  { id: 'ziyarat', title: 'زیارت‌ها', emoji: '🕌' },
  { id: 'munajat', title: 'مناجات‌ها', emoji: '💧' },
  { id: 'salavat', title: 'صلوات‌ها', emoji: '🌹' },
  { id: 'namaz', title: 'نمازهای مستحبی', emoji: '🕋' },
  { id: 'dua', title: 'دعاها', emoji: '📿' },
  { id: 'aadab', title: 'فضیلت، آداب و اعمال', emoji: '📖' },
]
export function classifyMafatih({ title, kind }) {
  const t = norm(title)
  const month = MONTHS.find(([fa]) => t.includes(`ماه ${fa}`) || (fa === 'رجب' && /رجب/.test(t)) || (fa === 'شعبان' && /شعبان/.test(t)) || (fa === 'رمضان' && /رمضان/.test(t)) || t.includes(fa === 'محرم' ? 'محرم' : '\u0000'))
  if (/^تعقیبات/.test(t)) return { group: 'after-prayer' }
  if (/^زیارت|^زیارات/.test(t) || kind === 'ziyarat') return { group: 'ziyarat' }
  if (month) return { group: 'month', month: month[1] }
  if (/روز (شنبه|یک ?شنبه|دوشنبه|سه ?شنبه|چهارشنبه|پنج ?شنبه|جمعه)|ساعت|طلوع|غروب|شبانه|صبح|شام/.test(t)) return { group: 'daily' }
  if (/^مناجات|مناجات/.test(t)) return { group: 'munajat' }
  if (/^صلوات|^صلوة/.test(t)) return { group: 'salavat' }
  if (/^نماز|^نمازی|^نمازهای|استخاره/.test(t)) return { group: 'namaz' }
  if (kind === 'dua') return { group: 'dua' }
  return { group: 'aadab' }
}

/** ساختار رسمی فهرست مفاتیح در erfan.ir (صفحه‌های /farsi/mafatih/index/1 تا 11). index = شمارهٔ صفحه */
export const MAFATIH_PARTS = [
  { id: 'mafatih', title: 'مفاتیح الجنان' },
  { id: 'baqiyat', title: 'رسالهٔ باقیات الصالحات' },
]
export const MAFATIH_CHAPTERS = [
  { index: 1, id: 'c1', part: 'mafatih', title: 'باب اول: ادعیه' },
  { index: 2, id: 'c2', part: 'mafatih', title: 'باب دوم: اعمال سال' },
  { index: 3, id: 'c3', part: 'mafatih', title: 'باب سوم: زیارات' },
  { index: 4, id: 'c4', part: 'mafatih', title: 'ملحقات مفاتیح الجنان' },
  { index: 5, id: 'c5', part: 'baqiyat', title: 'باب اول: اعمال شب و روز' },
  { index: 6, id: 'c6', part: 'baqiyat', title: 'باب دوم: نمازهای مستحبه' },
  { index: 7, id: 'c7', part: 'baqiyat', title: 'باب سوم: ادعیه و عوذات آلام و اسقام' },
  { index: 8, id: 'c8', part: 'baqiyat', title: 'باب چهارم: ادعیه منتخبه از کتاب کافی' },
  { index: 9, id: 'c9', part: 'baqiyat', title: 'باب پنجم: ذکر بعض احراز و ادعیه موجزه' },
  { index: 10, id: 'c10', part: 'baqiyat', title: 'باب ششم: خواص بعضی سوره و آیات' },
  { index: 11, id: 'c11', part: 'baqiyat', title: 'خاتمه: آداب اموات و ادعیه متعلق به آن' },
]

/** شناسهٔ آیتم‌های مفاتیح (mafatihNNN) به ترتیب ظهور در HTML صفحهٔ فهرست؛ تکراری حذف */
export function parseTocHtml(html) {
  const ids = []
  const seen = new Set()
  for (const m of String(html).matchAll(/href\s*=\s*["'][^"']*\/(mafatih\d+)(?:[\/"'?#])/g)) {
    if (!seen.has(m[1])) { seen.add(m[1]); ids.push(m[1]) }
  }
  return ids
}

/**
 * toc = { chapters: { "1": ["mafatih2", ...], ... } } → به هر آیتم `chapter` ("c1".."c11") می‌افزاید (اولین فصلی که آیتم را دارد).
 * خروجی: { items, chapters (فقط فصل‌های دارای آیتم، با count), orphans (آیتم‌های بی‌فصل), unknown (شناسه‌هایی که در داده نیستند) }
 */
export function applyToc(items, toc) {
  const byId = new Map(items.map((i) => [i.id, i]))
  const owner = new Map()
  const unknown = []
  for (const c of MAFATIH_CHAPTERS) {
    for (const id of toc?.chapters?.[String(c.index)] ?? []) {
      if (!byId.has(id)) { unknown.push(id); continue }
      if (!owner.has(id)) owner.set(id, c.id)
    }
  }
  const out = items.map((i) => (owner.has(i.id) ? { ...i, chapter: owner.get(i.id) } : { ...i, chapter: undefined }))
  const chapters = MAFATIH_CHAPTERS.map(({ index: _i, ...c }) => ({ ...c, count: out.filter((i) => i.chapter === c.id).length })).filter((c) => c.count > 0)
  return { items: out.map((i) => (i.chapter ? i : (({ chapter: _c, ...r }) => r)(i))), chapters, orphans: out.filter((i) => !i.chapter).map((i) => i.id), unknown }
}

/** اعتبارسنجی دادهٔ data/library (بدون fs). books: books.json، indexes: {bookId: {items}}، mdExists(bookId,id)→bool */
export function validateLibrary({ books, indexes, allowedHosts, mdExists, occasionIds, errors, warnings }) {
  const ok = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && allowedHosts.some((h) => x.hostname === h || x.hostname.endsWith(`.${h}`)) } catch { return false } }
  const out = []
  for (const b of books) {
    if (!ID_RE.test(b.id ?? '') || !b.title) { errors.push(`library/books.json: کتاب نامعتبر (${b.id})`); continue }
    const idx = indexes[b.id]
    if (!idx || !Array.isArray(idx.items)) { errors.push(`library/${b.id}/index.json پیدا نشد`); continue }
    const seen = new Set()
    const items = []
    for (const it of idx.items) {
      const w = `library/${b.id}: «${it?.title ?? it?.id}»`
      if (!it || !ID_RE.test(it.id ?? '') || !it.title) { errors.push(`${w}: id/title نامعتبر`); continue }
      if (seen.has(it.id)) { errors.push(`${w}: شناسهٔ تکراری`); continue }
      seen.add(it.id)
      if (!KINDS.includes(it.kind)) { errors.push(`${w}: kind نامعتبر (${it.kind})`); continue }
      if (!mdExists(b.id, it.id)) { errors.push(`${w}: فایل متن items/${it.id}.md نیست`); continue }
      const bad = (it.audios ?? []).filter((a) => !a?.src || !ok(a.src))
      if (bad.length) { errors.push(`${w}: ${bad.length} صوت با لینک غیرمجاز (allowedHosts)`); continue }
      const ids = (it.audios ?? []).map((a) => a.id)
      if (new Set(ids).size !== ids.length) { errors.push(`${w}: شناسهٔ صوت تکراری`); continue }
      const unk = (it.occasions ?? []).filter((o) => !occasionIds.has(o))
      if (unk.length) warnings.push(`${w}: مناسبت ناشناخته (${unk.join('، ')}) نادیده گرفته شد`)
      items.push({ ...it, ...(it.occasions ? { occasions: it.occasions.filter((o) => occasionIds.has(o)) } : {}) })
    }
    out.push({ book: b, items })
  }
  return out
}

// ---------- جداسازی حکمت‌های نهج‌البلاغه (فایل‌های بزرگ → آیتم‌های جدا) ----------
const stripHarakat = (s) => s.replace(/[\u064b-\u0652\u0670\u0640]/g, '').replace(/\u00a0/g, ' ')
const faDigits = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d])

/**
 * md بزرگ حکمت‌ها → آیتم‌ها. قاعده (طبق توضیح مالک): هر آیتم با «> N» + خط «- وَ قالَ عَلَيْهِ السَّلامُ: -» (یا «وَ فى حَديثِهِ …») شروع می‌شود؛
 * آیتم اول قالب متفاوت دارد («] قالَ … [») و تا اولین «> 2» ادامه دارد. «> N» های دیگر شمارندهٔ خطِ ادامه‌اند و حذف می‌شوند.
 * خروجی: [{ n, body (md، بدون عنوان) , snippet }]
 */
export function splitWisdom(md) {
  const L = String(md).split('\n')
  const mk = []
  L.forEach((l, i) => { const m = l.match(/^>\s*(\d+)\s*$/); if (m) mk.push({ i, n: +m[1] }) })
  const isStart = (m) => {
    const nxt = L.slice(m.i + 1, m.i + 4).find((x) => x.trim())
    return !!nxt && /^>\s*-\s*/.test(stripHarakat(nxt))
  }
  const starts = mk.filter((m) => m.n >= 2 && isStart(m))
  const firstContent = L.findIndex((l, i) => i > 2 && /^>/.test(l))
  const bounds = [{ from: firstContent, marker: -1 }, ...starts.map((m) => ({ from: m.i + 1, marker: m.i }))]
  const markerLines = new Set(mk.map((m) => m.i))
  const clean = (line) => {
    if (!/^>/.test(line)) return line
    let t = line.replace(/^>\s+/, '> ').replace(/\u00a0/g, ' ')
    t = t.replace(/^>\s*-\s*(.*?:)\s*-?\s*/, (_a, h) => `> ${h} `).replace(/^>\s*\]\s*(.*?:)\s*\[\s*/, (_a, h) => `> ${h} `)
    return t.replace(/\s+$/, '')
  }
  const out = []
  bounds.forEach((b, k) => {
    const end = k + 1 < bounds.length ? bounds[k + 1].marker : L.length
    const lines = L.slice(b.from, end).filter((_l, j) => !markerLines.has(b.from + j)).map(clean)
    const body = lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/(\n\*\s*)+\n*$/g, '').trim()
    const fa = lines.find((l) => l.trim() && !/^>/.test(l) && !/^\*+$/.test(l.trim())) ?? ''
    out.push({ n: k + 1, body, snippet: fa.replace(/^(و )?آن حضرت فرمود:?\s*|^در گفتار آن حضرت است:?\s*/, '').split(/\s+/).slice(0, 7).join(' ') })
  })
  return out
}

/** عنوان فارسی: «حکمت ۱۲» */
export const wisdomTitle = (prefix, n) => `${prefix} ${faDigits(n)}`
