import { describe, expect, it, vi } from 'vitest'
import { createModeration } from '../src/admin/moderation'
import { loginUrl, probeWorker, workerFetch } from '../src/admin/workerAdmin'

const BASE = 'https://api.haramapp.ir'
type Call = [string, RequestInit]
const mockFetch = (res: () => Response) => vi.fn(async () => res()) as unknown as typeof fetch & { mock: { calls: Call[] } }

describe('workerFetch', () => {
  it('آدرس GitHub را بازنویسی، Authorization را حذف و کوکی/هدر مدیر را اضافه می‌کند', async () => {
    const f = mockFetch(() => new Response('{}'))
    await workerFetch(BASE, f)('https://api.github.com/repos/o/r/contents/data/a.json?ref=main', { headers: { Accept: 'x', Authorization: 'Bearer SECRET' } })
    const [url, init] = f.mock.calls[0]
    expect(url).toBe(`${BASE}/admin-api/gh/repos/o/r/contents/data/a.json?ref=main`)
    expect(init.credentials).toBe('include')
    const h = init.headers as Record<string, string>
    expect(h['X-Admin']).toBe('1')
    expect(h.Accept).toBe('x')
    expect(JSON.stringify(h)).not.toContain('SECRET')
  })
  it('آدرس غیر GitHub رد می‌شود', () => {
    expect(() => workerFetch(BASE, mockFetch(() => new Response('{}')))('https://evil.com/x')).toThrow()
  })
})

describe('probeWorker / loginUrl', () => {
  it('۲۰۰ با ایمیل = ورود معتبر؛ ۴۰۱، خطای شبکه یا بدنهٔ ناقص = نه', async () => {
    expect(await probeWorker(BASE, mockFetch(() => new Response(JSON.stringify({ ok: true, data: { email: 'a@b.c' } }))))).toEqual({ email: 'a@b.c' })
    expect(await probeWorker(BASE, mockFetch(() => new Response('{}', { status: 401 })))).toBeNull()
    expect(await probeWorker(BASE, mockFetch(() => new Response(JSON.stringify({ ok: true }))))).toBeNull()
    expect(await probeWorker(BASE, (async () => { throw new Error('cors') }) as unknown as typeof fetch)).toBeNull()
  })
  it('loginUrl مقصد بازگشت را کدگذاری می‌کند', () => {
    expect(loginUrl(BASE, 'https://haramapp.ir/admin?x=1')).toBe(`${BASE}/admin-api/login?return=${encodeURIComponent('https://haramapp.ir/admin?x=1')}`)
  })
})

describe('moderation: حالت Worker', () => {
  it('بدون adminToken در بدنه، با کوکی و هدر X-Admin', async () => {
    const f = mockFetch(() => new Response(JSON.stringify({ ok: true, data: { items: [], total: 0 } })))
    const m = createModeration(`${BASE}/admin-api/apps`, '', f, { worker: true })
    await m.list()
    await m.reject('id9')
    const [, a] = f.mock.calls[0]
    const [, b] = f.mock.calls[1]
    expect(a.credentials).toBe('include')
    expect((a.headers as Record<string, string>)['X-Admin']).toBe('1')
    expect(JSON.parse(String(a.body))).toEqual({ action: 'adminMessages' })
    expect(JSON.parse(String(b.body))).toEqual({ action: 'adminModerate', id: 'id9', decision: 'reject' })
  })
})
