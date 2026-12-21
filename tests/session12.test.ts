import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildArtists, musicOfArtist } from '../src/content/artists'
import { pickPool } from '../src/content/library'
import { groupByCategory } from '../src/content/selectors'
import type { Music } from '../src/content/types'
import { __resetOfflineForTests, initOffline, isOffline, OfflineError, offlineUrl, saveOffline, scheduleRemove, undoRemove } from '../src/lib/offline'
import { sanitize } from '../src/lib/settings'

const mk = (id: string, artist: string, cats: string[] = [], extra: Partial<Music> = {}): Music =>
  ({ id, title: id, artist, src: 'https://x/a.mp3', order: 1, pinned: false, categories: cats, addedAt: '2026-01-01', ...extra })

describe('مداحان', () => {
  it('گروه‌بندی با نرمال‌سازی ی/ک، شمارش و تصویر از جدیدترین کاور', () => {
    const list = [
      mk('a', 'مهدي رسولی', [], { cover: 'old.png', addedAt: '2026-01-01' }),
      mk('b', 'مهدی رسولی', [], { cover: 'new.png', addedAt: '2026-05-01' }),
      mk('c', 'حسین طاهری'),
      mk('d', ''),
    ]
    const a = buildArtists(list, (p) => `/m/${p}`)
    expect(a.map((x) => x.count)).toEqual([2, 1])
    expect(a[0].image).toBe('/m/new.png')
    expect(a[1].image).toBeUndefined()
    expect(musicOfArtist(list, a[0].id).map((m) => m.id)).toEqual(['a', 'b'])
  })
})

describe('گروه‌بندی دسته‌ها برای ردیف‌های افقی', () => {
  const cats = [{ id: 'x', title: 'X', order: 2 }, { id: 'y', title: 'Y', order: 1 }, { id: 'other', title: 'سایر', order: 9 }]
  const items = [mk('1', 'a', ['x']), mk('2', 'a', ['x', 'y']), mk('3', 'a', []), mk('4', 'a', ['zzz'])]
  it('ترتیب دسته‌ها و «سایر» آخر', () => {
    const g = groupByCategory(items, cats)
    expect(g.map((x) => x.id)).toEqual(['y', 'x', 'other'])
    expect(g[2].items.map((i) => i.id)).toEqual(['3', '4'])
  })
  it('دستهٔ مناسبت فعال (boost) اول می‌آید', () => {
    expect(groupByCategory(items, cats, ['x'])[0].id).toBe('x')
  })
})

describe('نکتهٔ ساعت', () => {
  it('نهج‌البلاغه فقط حکمت‌ها (در صورت وجود)', () => {
    const items = [{ kind: 'sermon' }, { kind: 'wisdom' }]
    expect(pickPool('nahj', items)).toEqual([{ kind: 'wisdom' }])
    expect(pickPool('nahj', [{ kind: 'sermon' }])).toHaveLength(1)
    expect(pickPool('sahifa', items)).toHaveLength(2)
  })
})

describe('تنظیمات', () => {
  it('مقدار نامعتبر به پیش‌فرض برمی‌گردد', () => {
    expect(sanitize({ theme: 'x', font: 'naskh', ui: 7 })).toEqual({ theme: 'system', font: 'naskh', ui: 1 })
    expect(sanitize(null).font).toBe('vazir')
  })
})

describe('ذخیرهٔ آفلاین (IndexedDB)', () => {
  const t = { id: 'music:1', title: 'یک', src: 'https://h/a.mp3' }
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    globalThis.indexedDB = new IDBFactory() // پایگاه تازه برای هر تست
    __resetOfflineForTests()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:fake', revokeObjectURL: () => undefined }))
  })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  const okFetch = () => vi.stubGlobal('fetch', vi.fn(async () => new Response(new Blob(['abc']), { status: 200, headers: { 'content-type': 'audio/mpeg' } })))

  it('ذخیره، خواندن آدرس و حذف با مهلت ۵ ثانیه', async () => {
    okFetch(); await initOffline()
    await saveOffline(t)
    expect(isOffline(t.id)).toBe(true)
    expect(await offlineUrl(t.id)).toBe('blob:fake')
    scheduleRemove([t.id])
    expect(isOffline(t.id)).toBe(false) // معوق: پنهان
    await vi.advanceTimersByTimeAsync(5100)
    __resetOfflineForTests(); await initOffline()
    expect(isOffline(t.id)).toBe(false) // واقعاً پاک شد
  })
  it('بازگردانی قبل از پایان مهلت', async () => {
    okFetch(); await initOffline(); await saveOffline(t)
    const ids = scheduleRemove([t.id])
    undoRemove(ids)
    await vi.advanceTimersByTimeAsync(6000)
    __resetOfflineForTests(); await initOffline()
    expect(isOffline(t.id)).toBe(true)
  })
  it('خطای CORS کد cors می‌دهد و چیزی ذخیره نمی‌شود', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    await initOffline()
    await expect(saveOffline(t)).rejects.toMatchObject({ code: 'cors' })
    expect(isOffline(t.id)).toBe(false)
    expect(new OfflineError('http', 'x').code).toBe('http')
  })
})
