import { describe, expect, it } from 'vitest'
import { foldArabic, parseBooks, parseIndex, searchItems, libraryAsPrayer } from '../src/content/library'

const idx = parseIndex({
  parts: [{ id: 'p', title: 'P' }],
  chapters: [{ id: 'c1', part: 'p', title: 'باب', count: 2 }, { bad: 1 }],
  items: [
    { id: 'a', title: 'دعای کمیل', kind: 'dua', chapter: 'c1', audios: [{ id: 'a1', label: 'x', src: 'https://x.ir/a.mp3' }, { nope: 1 }] },
    { id: 'b', title: 'اَللّٰهُمَّ إِنِّي أَسْأَلُكَ', kind: 'dua', number: 7 },
    { title: 'بدون id' },
  ],
})

describe('library helpers', () => {
  it('حرکات و ی/ک عربی را یکسان می‌کند', () => {
    expect(foldArabic('اَللّٰهُمَّ')).toBe(foldArabic('اللهم'))
    expect(foldArabic('كتاب ۱۲')).toBe('کتاب 12')
  })
  it('پارسر موارد خراب را حذف می‌کند', () => {
    expect(idx.items.map((i) => i.id)).toEqual(['a', 'b'])
    expect(idx.chapters).toHaveLength(1)
    expect(idx.items[0].audios).toHaveLength(1)
    expect(parseBooks({ books: [{ id: 'x', title: 'T', order: 2 }, { id: 'y', title: 'U', order: 1 }, 5] }).map((b) => b.id)).toEqual(['y', 'x'])
  })
  it('جستجو: همهٔ کلمه‌ها، بدون اعراب، با شماره', () => {
    expect(searchItems(idx.items, 'اللهم اسالک').map((i) => i.id)).toEqual(['b'])
    expect(searchItems(idx.items, 'کمیل').map((i) => i.id)).toEqual(['a'])
    expect(searchItems(idx.items, '۷').map((i) => i.id)).toEqual(['b'])
    expect(searchItems(idx.items, '  ')).toEqual([])
  })
  it('آیتم کتابخانه به Prayer مجازی با شناسهٔ lib- تبدیل می‌شود', () => {
    const p = libraryAsPrayer(idx.items[0])
    expect(p.id).toBe('lib-a')
    expect(p.audios).toHaveLength(1)
  })
})

import { excerpt, hourSeed, seeded } from '../src/content/library'
describe('کارت ساعتی', () => {
  it('excerpt ترجمهٔ فارسی را ترجیح می‌دهد و کوتاه می‌کند', () => {
    const md = '# عنوان\n\n> عربی طولانی طولانی طولانی\n\nترجمهٔ فارسی این متن است و باید نشان داده شود.\n'
    expect(excerpt(md)).toBe('ترجمهٔ فارسی این متن است و باید نشان داده شود.')
    expect(excerpt('> فقط عربی بلندتر از پانزده')).toContain('فقط عربی')
    expect(excerpt(`# t\n\n${'کلمه '.repeat(100)}`, 50).endsWith('…')).toBe(true)
  })
  it('بذر ساعتی ثابت در یک ساعت و در محدوده است', () => {
    const t = Date.UTC(2026, 11, 19, 10, 5)
    expect(hourSeed(t)).toBe(hourSeed(t + 10 * 60_000))
    expect(hourSeed(t)).not.toBe(hourSeed(t + 3_600_000))
    for (let i = 0; i < 500; i++) { const v = seeded(hourSeed(Date.UTC(2026, 0, 1) + i * 3_600_000), 7, 3); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(7) }
    expect(seeded(1, 0)).toBe(0)
  })
})
