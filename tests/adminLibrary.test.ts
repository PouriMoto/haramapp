import { describe, expect, it } from 'vitest'
import { listArtists, renameArtist, serializeAliases } from '../src/admin/artistsAdmin'
import { detectIndent, normalizeAudios, patchItem, searchItems, serializeIndex } from '../src/admin/libraryEdit'
import { resolveArtist } from '../scripts/lib/madahiCore.mjs'
import { toFa } from '../scripts/fa-artists.mjs'
import { suggestCategories } from '../src/admin/madahiSuggest'
import { LOG_PATH, LocalSavedError, addEntries, groupByDay, isNetworkError, parseBundle, parseLog, serializeLog, stepStatus, toText, withOps } from '../src/admin/ops'
import { isLongMessage } from '../src/features/home/RecentMessages'

const items = [
  { id: '1', title: 'a', src: 'x', artist: 'Ali Reza' }, { id: '2', title: 'b', src: 'x', artist: 'Ali  Reza' },
  { id: '3', title: 'c', src: 'x' }, { id: '4', title: 'd', src: 'x', artist: 'Hidden' },
]
describe('مداحان در استودیو', () => {
  it('فهرست و تغییر نام سراسری و ادغام', () => {
    const meta = { '3': { a: 'علی' }, '4': { h: 1 as const } }
    let al = {}
    let rows = listArtists(items, meta, al)
    expect(rows.map((r) => [r.name, r.count])).toEqual([['Ali Reza', 2], ['علی', 1]])
    al = renameArtist(al, rows, 'Ali Reza', 'علیرضا')
    expect(resolveArtist('Ali  Reza', al)).toBe('علیرضا')
    rows = listArtists(items, meta, al)
    al = renameArtist(al, rows, 'علی', 'علیرضا') // ادغام
    rows = listArtists(items, meta, al)
    expect(rows).toHaveLength(1); expect(rows[0].count).toBe(3)
    expect(serializeAliases({ b: '2', a: '1' })).toBe('{\n  "a": "1",\n  "b": "2"\n}\n')
  })
  it('فارسی‌سازی لاتین', () => {
    expect(toFa('Mohammadreza Hemmati')).toEqual({ fa: 'محمدرضا همتی', exact: true })
    expect(toFa('Zzz Qux').exact).toBe(false)
  })
})
describe('ویرایش کتابخانه', () => {
  const idx = { source: 's', items: [{ id: 'a', title: 'اول', number: 1 }, { id: 'b', title: 'دوم', number: 2, occasions: ['x'] }] }
  it('patch و حذف فیلد خالی', () => {
    const n = patchItem(idx, 'b', { occasions: [], title: 'دوم!' })
    expect(n.items[1]).toEqual({ id: 'b', title: 'دوم!', number: 2 })
    expect(idx.items[1].occasions).toEqual(['x'])
  })
  it('صوت‌ها نرمال می‌شوند', () => {
    const r = normalizeAudios([{ id: 'z', src: ' u1 ' }, { id: 'y', src: '' }, { id: 'q', src: 'u2', default: true }])
    expect(r).toEqual([{ id: 'a1', src: 'u1' }, { id: 'a2', src: 'u2', default: true }].map((x) => ({ ...x, label: undefined })))
  })
  it('فرورفتگی، جستجو، طولانی‌بودن پیام', () => {
    expect(detectIndent('{\n "a": 1\n}')).toBe(1); expect(detectIndent('{\n    "a"')).toBe(4)
    expect(serializeIndex({ items: [] }, 1)).toBe('{\n "items": []\n}\n')
    expect(searchItems(idx.items, '2').map((i) => i.id)).toEqual(['b'])
    expect(isLongMessage('کوتاه')).toBe(false); expect(isLongMessage('الف'.repeat(200))).toBe(true)
  })
})

describe('پیشنهاد دستهٔ مداحی', () => {
  const valid = ['muharram', 'imam-hosein', 'fatemiyeh', 'fatemeh', 'imam-mahdi', 'imam-ali', 'imam-reza', 'jihad']
  it('قاعده‌ها و حذف نام مداح', () => {
    expect(suggestCategories('نوحه کشتی شکست خورده طوفان کربلا محمود کریمی', 'محمود کریمی', valid)).toEqual(['muharram', 'imam-hosein'])
    expect(suggestCategories('مداحی آقای خوبم میدونی بی تو مهدی رسولی', 'مهدی رسولی', valid)).toEqual([]) // مهدی = نام مداح
    expect(suggestCategories('مداحی ای امام مهدی بیا', 'x', valid)).toEqual(['imam-mahdi'])
    expect(suggestCategories('مداحی ننه زهرا زمین خوردم', '', valid)).toContain('fatemeh')
    expect(suggestCategories('مداحی علیرضا', '', valid)).toEqual([]) // علیرضا ≠ علی
    expect(suggestCategories('مداحی بر شهدا', '', ['muharram'])).toEqual([]) // دستهٔ نامعتبر پیشنهاد نمی‌شود
  })
})

describe('لاگ و چک‌لیست مالک', () => {
  const e = (o: object) => ({ id: Math.random().toString(), t: '2026-12-21T10:00:00Z', kind: 'check' as const, title: 't', ...o })
  it('آخرین وضعیت هر گام و گروه‌بندی تاریخ', () => {
    const d = addEntries({ entries: [] }, [e({ stepId: 'a', status: 'fail' }), e({ stepId: 'a', status: 'ok', t: '2026-12-21T11:00:00Z' }), e({ kind: 'note' })])
    expect(stepStatus(d).a.status).toBe('ok')
    expect(groupByDay(d)).toHaveLength(1)
    expect(toText(d)).toContain('[a]')
    expect(parseLog(serializeLog(d)).entries).toHaveLength(3)
    expect(parseLog('خراب').entries).toEqual([])
  })
  it('بستهٔ محلی فقط داخل data/ معتبر است', () => {
    expect(parseBundle(JSON.stringify({ kind: 'haram-pending-commit', message: 'm', createdAt: 'x', changes: [{ path: 'data/a.json', text: '{}' }] })).changes).toHaveLength(1)
    expect(() => parseBundle(JSON.stringify({ kind: 'haram-pending-commit', changes: [{ path: '.github/x.yml', text: '' }] }))).toThrow()
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true)
    expect(isNetworkError(new Error('HTTP 409'))).toBe(false)
  })
  it('withOps: لاگ در همان commit؛ خطای شبکه ← LocalSavedError', async () => {
    const calls: { files: { path: string; text?: string }[]; msg: string }[] = []
    let fail = false
    const inner = { mode: 'github' as const, getText: async () => null, history: async () => [], runFor: async () => null,
      commit: async (files: { path: string; text?: string }[], msg: string) => { if (fail) throw new TypeError('Failed to fetch'); calls.push({ files, msg }); return 'sha' } }
    const b = withOps(inner)
    await b.commit([{ path: 'data/x.json', text: '1' }], 'تست')
    expect(calls[0].files.map((f) => f.path)).toEqual(['data/x.json', LOG_PATH])
    expect(calls[0].files[1].text).toContain('تست')
    await b.commit([], 'فقط گزارش')
    expect(calls[1].msg).toContain('[skip ci]')
    fail = true
    const dl = globalThis.document
    // @ts-expect-error محیط تست node: دانلود را بی‌اثر می‌کنیم
    globalThis.document = { createElement: () => ({ click() {}, remove() {} }), body: { appendChild() {} } }
    // @ts-expect-error URL.createObjectURL در node
    globalThis.URL.createObjectURL = () => 'blob:x'
    await expect(b.commit([{ path: 'data/y.json', text: '2' }], 'قطع')).rejects.toBeInstanceOf(LocalSavedError)
    globalThis.document = dl
  })
})
