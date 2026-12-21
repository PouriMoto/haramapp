// data/library/** → { books, indexes, copies, errors, warnings } (بدون نوشتن؛ نوشتن با build-content.mjs)
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { validateLibrary } from './libraryCore.mjs'

const exists = (p) => stat(p).then(() => true, () => false)

export async function buildLibrary(dataDir, { allowedHosts, occasionIds }) {
  const errors = []
  const warnings = []
  const dir = join(dataDir, 'library')
  let books
  try { books = JSON.parse(await readFile(join(dir, 'books.json'), 'utf8')).books } catch (e) {
    return e.code === 'ENOENT' ? { books: [], indexes: {}, copies: [], errors, warnings } : { books: [], indexes: {}, copies: [], errors: [`data/library/books.json: ${e.message}`], warnings }
  }
  const indexes = {}
  const have = new Set()
  for (const b of books) {
    try { indexes[b.id] = JSON.parse(await readFile(join(dir, b.id, 'index.json'), 'utf8')) } catch (e) { errors.push(`data/library/${b.id}/index.json: ${e.code === 'ENOENT' ? 'پیدا نشد' : e.message}`); continue }
    for (const it of indexes[b.id].items ?? []) if (await exists(join(dir, b.id, 'items', `${it.id}.md`))) have.add(`${b.id}/${it.id}`)
  }
  const res = validateLibrary({ books, indexes, allowedHosts, occasionIds, errors, warnings, mdExists: (b, id) => have.has(`${b}/${id}`) })
  const outBooks = res.map((r) => ({ ...r.book, count: r.items.length }))
  const outIdx = Object.fromEntries(res.map((r) => {
    const src = indexes[r.book.id]
    const chapterIds = new Set((src.chapters ?? []).map((c) => c.id))
    const bad = r.items.filter((i) => i.chapter && !chapterIds.has(i.chapter))
    if (bad.length) errors.push(`library/${r.book.id}: ${bad.length} آیتم با فصل ناشناخته (مثلاً ${bad[0].id}: ${bad[0].chapter})`)
    return [r.book.id, { ...(src.parts ? { parts: src.parts } : {}), ...(src.chapters ? { chapters: src.chapters } : {}), items: r.items }]
  }))
  const copies = res.flatMap((r) => r.items.map((it) => ({ from: join(dir, r.book.id, 'items', `${it.id}.md`), to: `library/${r.book.id}/items/${it.id}.md` })))
  for (const b of outBooks) {
    if (!b.cover) continue
    const f = join(dir, 'covers', `${b.id}.webp`)
    if (await exists(f)) copies.push({ from: f, to: b.cover })
    else { warnings.push(`library/${b.id}: کاور data/library/covers/${b.id}.webp پیدا نشد`); delete b.cover }
  }
  return { books: outBooks, indexes: outIdx, copies, errors, warnings }
}
