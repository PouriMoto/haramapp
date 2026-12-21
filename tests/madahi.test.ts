import { describe, expect, it } from 'vitest'
import { buildMadahi, cleanTitle } from '../scripts/lib/madahiCore.mjs'
import { parseMadahi } from '../src/content/madahi'
import { changedCount, matches, serializeMeta, setEntry } from '../src/admin/madahiMeta'

const opts = { allowedHosts: ['dls.musics-fa.com'], categoryIds: ['muharram', 'fatemiyeh'] }
const items = [
  { id: '1', title: 'مداحی  گریه کن حسین', src: 'https://dls.musics-fa.com/a.mp3', artist: 'X', date: '2026-01-02' },
  { id: '2', title: 'نوحه دوم', src: 'https://dls.musics-fa.com/b.mp3', date: '2026-03-01' },
  { id: '3', title: 'میزبان نامجاز', src: 'https://evil.example/c.mp3' },
  { id: '4', title: 'پنهان‌شده', src: 'https://dls.musics-fa.com/d.mp3' },
]

describe('ساخت آرشیو مداحی', () => {
  it('meta اعمال می‌شود؛ پنهان و میزبان نامجاز کنار می‌روند؛ دستهٔ ناشناخته حذف می‌شود', () => {
    const meta = { '1': { k: ['muharram', 'nope'], a: 'حاج رسولی' }, '4': { h: 1 }, '99': { k: ['muharram'] } }
    const r = buildMadahi(items, meta, opts)
    expect(r.errors).toEqual([])
    expect(r.out.items.map((x) => x.id)).toEqual(['2', '1']) // جدیدترین اول
    const one = r.out.items.find((x) => x.id === '1')!
    expect(one).toMatchObject({ t: 'گریه کن حسین', a: 'حاج رسولی', k: ['muharram'] })
    expect(r.warnings.join(' ')).toMatch(/allowedHosts/)
    expect(r.warnings.join(' ')).toMatch(/99/)
    expect(r.out.tagged).toBe(1)
  })
  it('عنوان: پیشوند «مداحی» برداشته می‌شود', () => { expect(cleanTitle('مداحی   نزدیک‌تر')).toBe('نزدیک‌تر') })
  it('ورودی خراب خطا می‌دهد', () => { expect(buildMadahi({}, {}, opts).errors.length).toBe(1) })
})

describe('خواندن در کلاینت', () => {
  it('ردیف‌های نامعتبر رد و شناسه با md شروع می‌شود', () => {
    const m = parseMadahi({ items: [{ id: '5', t: 'الف', s: 'https://h/x.mp3', k: ['muharram'] }, { id: '6', t: 'ب', s: 'http://h/x.mp3' }, { t: 'ج' }] })
    expect(m).toHaveLength(1)
    expect(m[0]).toMatchObject({ id: 'md5', categories: ['muharram'], artist: '' })
    expect(parseMadahi(null)).toEqual([])
  })
})

describe('برچسب‌زنی استودیو', () => {
  it('فیلترها، پاک‌سازی ورودی خالی و خروجی خط‌به‌خط', () => {
    let m = setEntry({}, '2', { a: ' م ', k: ['muharram', 'muharram'] })
    expect(m['2']).toEqual({ a: 'م', k: ['muharram'] })
    expect(matches('tagged', m['2'])).toBe(true)
    expect(matches('todo', m['3'])).toBe(true)
    m = setEntry(m, '4', { h: 1 })
    expect(matches('hidden', m['4'])).toBe(true)
    expect(matches('todo', m['4'])).toBe(false)
    expect(setEntry(m, '2', { a: '', k: [] })['2']).toBeUndefined()
    expect(serializeMeta(m).split('\n').length).toBe(5)
    expect(changedCount({}, m)).toBe(2)
  })
})
