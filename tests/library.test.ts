import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseManifest } from '../src/content/manifest'
// @ts-expect-error اسکریپت JS خالص
import { buildContent } from '../scripts/lib/buildContent.mjs'
// @ts-expect-error اسکریپت JS خالص
import { buildLibrary } from '../scripts/lib/buildLibrary.mjs'
// @ts-expect-error اسکریپت JS خالص
import { classifyMafatih, cleanTitle, normalizeAudios } from '../scripts/lib/libraryCore.mjs'

const HOSTS = ['file.erfan.ir']
const A = (n: number) => `https://file.erfan.ir/f/${n}.mp3`

describe('libraryCore', () => {
  it('عنوان: حروف عربی → فارسی و حذف «ترجمه» صحیفه', () => {
    expect(cleanTitle('خطبه   پس از بازگشت از صفّين', 'nahj')).toBe('خطبه پس از بازگشت از صفّین')
    expect(cleanTitle('( دعا در توحید ) ترجمه استاد حسین انصاریان', 'sahifa')).toBe('دعا در توحید')
  })
  it('صوت‌ها: پیش‌فرض اول، تکراری/غیرمجاز حذف، «بخش - قاری» تفکیک، متن عربی دست‌نخورده', () => {
    const r = normalizeAudios([
      { label: 'ب - علی', url: A(2) }, { label: 'الف', url: A(1), isDefault: true },
      { label: 'تکراری', url: A(1) }, { label: 'بد', url: 'http://evil.com/x.mp3' },
    ], HOSTS)
    expect(r.audios.map((a: { src: string }) => a.src)).toEqual([A(1), A(2)])
    expect(r.audios[0]).toMatchObject({ id: 'a1', default: true })
    expect(r.audios[1]).toMatchObject({ id: 'a2', part: 'ب', reciter: 'علی' })
    expect(r.dropped).toBe(2)
    expect(normalizeAudios([{ label: 'اللّٰهُمَّ اهْدِنِي', url: A(3) }], HOSTS).audios[0].label).toBe('اللّٰهُمَّ اهْدِنِي')
  })
  it('گروه‌بندی مفاتیح', () => {
    expect(classifyMafatih({ title: 'تعقیبات نماز ظهر', kind: 'dua' }).group).toBe('after-prayer')
    expect(classifyMafatih({ title: 'زیارت عاشورا', kind: 'ziyarat' }).group).toBe('ziyarat')
    expect(classifyMafatih({ title: 'اعمال مشترک ماه رجب', kind: 'other' })).toEqual({ group: 'month', month: 'rajab' })
    expect(classifyMafatih({ title: 'دعای روز شنبه', kind: 'dua' }).group).toBe('daily')
    expect(classifyMafatih({ title: 'فضیلت چیزی', kind: 'other' }).group).toBe('aadab')
  })
})

describe('چند صوت برای دعا (build + کلاینت)', () => {
  it('audio قدیمی پیش‌فرض می‌شود و audios به manifest می‌رسد؛ کلاینت لینک ناامن را حذف می‌کند', async () => {
    const d = await mkdtemp(join(tmpdir(), 'data-'))
    await writeFile(join(d, 'content.json'), JSON.stringify({ prayers: [{ id: 'p', title: 'پ', audio: A(1), audios: [{ label: 'قاری دوم', src: A(2) }] }] }))
    const r = await buildContent(d)
    expect(r.errors).toEqual([])
    const p = r.manifest.prayers[0]
    expect(p.audio).toBe(A(1))
    expect(p.audios.map((a: { src: string }) => a.src)).toEqual([A(1), A(2)])
    const parsed = parseManifest({ ...r.manifest, prayers: [{ ...p, audios: [...p.audios, { id: 'x', label: 'x', src: 'http://bad/x.mp3' }] }] })
    expect(parsed.prayers[0].audios).toHaveLength(2)
  })
  it('audios با میزبان غیرمجاز خطای فارسی می‌دهد', async () => {
    const d = await mkdtemp(join(tmpdir(), 'data-'))
    await writeFile(join(d, 'content.json'), JSON.stringify({ prayers: [{ id: 'p', title: 'پ', audios: [{ label: 'x', src: 'https://evil.com/a.mp3' }] }] }))
    expect((await buildContent(d)).errors[0]).toMatch(/audios/)
  })
})

describe('buildLibrary', () => {
  it('اعتبارسنجی: متن گم‌شده، صوت غیرمجاز، مناسبت ناشناخته', async () => {
    const d = await mkdtemp(join(tmpdir(), 'data-'))
    await mkdir(join(d, 'library/b/items'), { recursive: true })
    await writeFile(join(d, 'library/books.json'), JSON.stringify({ books: [{ id: 'b', title: 'کتاب' }] }))
    await writeFile(join(d, 'library/b/items/ok.md'), '# x')
    await writeFile(join(d, 'library/b/items/bad.md'), '# x')
    await writeFile(join(d, 'library/b/index.json'), JSON.stringify({ items: [
      { id: 'ok', title: 'خوب', kind: 'dua', number: 1, occasions: ['ramadan', 'zzz'], audios: [{ id: 'a1', label: 'x', src: A(1) }] },
      { id: 'nomd', title: 'بی‌متن', kind: 'dua', number: 2 },
      { id: 'bad', title: 'بد', kind: 'dua', number: 3, audios: [{ id: 'a1', label: 'x', src: 'https://evil.com/a.mp3' }] },
    ] }))
    const r = await buildLibrary(d, { allowedHosts: HOSTS, occasionIds: new Set(['ramadan']) })
    expect(r.errors).toHaveLength(2)
    expect(r.warnings[0]).toMatch(/zzz/)
    expect(r.books[0].count).toBe(1)
    expect(r.indexes.b.items[0].occasions).toEqual(['ramadan'])
    expect(r.copies).toHaveLength(1)
  })
  it('بدون data/library خطا نمی‌دهد', async () => {
    const d = await mkdtemp(join(tmpdir(), 'data-'))
    expect((await buildLibrary(d, { allowedHosts: HOSTS, occasionIds: new Set() })).errors).toEqual([])
  })
})

// @ts-expect-error اسکریپت JS خالص
import { applyToc, audioMode, parseTocHtml, resolveLibraryRefs } from '../scripts/lib/libraryCore.mjs'

describe('TOC مفاتیح', () => {
  it('parseTocHtml: ترتیب حفظ، تکراری و لینک غیرمفاتیح حذف', () => {
    const html = `<a href="https://erfan.ir/mafatih5/x">a</a><a href="/mafatih2/y">b</a><a href="/about">c</a><a href="/mafatih5/z">d</a><a href='https://erfan.ir/farsi/mafatih/index/2'>e</a>`
    expect(parseTocHtml(html)).toEqual(['mafatih5', 'mafatih2'])
  })
  it('applyToc: اولین فصل مالک است؛ یتیم و ناشناخته گزارش می‌شود', () => {
    const items = [{ id: 'mafatih2' }, { id: 'mafatih3' }, { id: 'mafatih9' }]
    const r = applyToc(items, { chapters: { 1: ['mafatih2'], 2: ['mafatih2', 'mafatih3', 'mafatih404'] } })
    expect(r.items.map((i: { chapter?: string }) => i.chapter)).toEqual(['c1', 'c2', undefined])
    expect(r.chapters.map((c: { id: string; count: number }) => `${c.id}:${c.count}`)).toEqual(['c1:1', 'c2:1'])
    expect(r.orphans).toEqual(['mafatih9'])
    expect(r.unknown).toEqual(['mafatih404'])
  })
})

describe('libraryRef و audioMode', () => {
  const lib = { b: { items: [{ id: 'mafatih1', audios: [{ id: 'a1', label: 'x', src: A(1), default: true }, { id: 'a2', label: 'y', src: A(2) }] }] } }
  it('صوت دعا اول، صوت کتابخانه بدون تکرار؛ پیش‌فرض = audio دعا؛ متن فقط با libraryText', () => {
    const p = { id: 'p', title: 'پ', audio: A(2), audios: [{ id: 'a1', label: 'صوت اصلی', src: A(2), default: true }], libraryRef: 'mafatih1' } as Record<string, unknown>
    expect(resolveLibraryRefs([p], lib).errors).toEqual([])
    expect((p.audios as { src: string }[]).map((a) => a.src)).toEqual([A(2), A(1)])
    expect(p.audio).toBe(A(2))
    expect(p.text).toBeUndefined()
    const q = { id: 'q', title: 'ق', libraryRef: 'mafatih1', libraryText: true } as Record<string, unknown>
    resolveLibraryRefs([q], lib)
    expect(q.text).toBe('library/b/items/mafatih1.md')
    expect(q.audio).toBe(A(1))
  })
  it('مرجع ناموجود خطای فارسی می‌دهد', () => {
    expect(resolveLibraryRefs([{ id: 'p', title: 'پ', libraryRef: 'nope' }], lib).errors[0]).toMatch(/nope/)
  })
  it('audioMode: اعراب = بخش‌ها، نام قاری = قاری‌ها، تک‌صوت = هیچ', () => {
    expect(audioMode([{ label: 'اللّٰهُمَّ اهْدِنِی' }, { label: 'سُبْحانَ اللّٰهِ' }])).toBe('parts')
    expect(audioMode([{ label: 'علی فانی' }, { label: 'استاد انصاریان' }])).toBe('reciters')
    expect(audioMode([{ label: 'x' }])).toBeUndefined()
  })
})
