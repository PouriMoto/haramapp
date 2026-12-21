import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handle, resetJwksCache } from '../worker/src/index.mjs'

const ORIGIN = 'https://haramapp.ir'
const TEAM = 'team.cloudflareaccess.com'
const AUD = 'aud123'
const ENV = {
  ALLOWED_ORIGINS: `${ORIGIN},https://pourimoto.github.io`,
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/X/exec',
  PROXY_KEY: 'pk-secret', ADMIN_TOKEN: 'adm-secret', GITHUB_PAT: 'ghp_secret', GITHUB_REPO: 'PouriMoto/haramapp.ir',
  ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD, IP_SALT: 'salt',
}
type Env = Record<string, string | undefined>

const b64u = (b: ArrayBuffer | string) => {
  const bytes = typeof b === 'string' ? new TextEncoder().encode(b) : new Uint8Array(b)
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

let sharedKp: CryptoKeyPair | null = null // یک جفت‌کلید برای کل فایل (مثل Access که کلید ثابت دارد)
async function makeJwt(over: Record<string, unknown> = {}, tamper = false) {
  sharedKp ??= await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])
  const kp = sharedKp
  const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' }
  const head = b64u(JSON.stringify({ alg: 'RS256', kid: 'k1' }))
  const claims = { iss: `https://${TEAM}`, aud: [AUD], exp: Math.floor(Date.now() / 1000) + 600, email: 'Admin@Example.com', ...over }
  const body = b64u(JSON.stringify(claims))
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(`${head}.${body}`))
  const token = `${head}.${body}.${b64u(sig)}`
  return { token: tamper ? token.slice(0, -4) + 'AAAA' : token, jwk }
}

let calls: { url: string; init?: RequestInit }[] = []
let reply: (url: string, init?: RequestInit) => Response
const real = globalThis.fetch

beforeEach(() => {
  calls = []
  resetJwksCache()
  reply = () => new Response(JSON.stringify({ ok: true, data: 1 }))
  globalThis.fetch = vi.fn(async (u: unknown, init?: RequestInit) => {
    const url = String(u)
    calls.push({ url, init })
    return reply(url, init)
  }) as unknown as typeof fetch
})
afterEach(() => { globalThis.fetch = real })

const req = (path: string, init: RequestInit & { origin?: string } = {}) => {
  const { origin, ...rest } = init
  return new Request(`https://api.haramapp.ir${path}`, { ...rest, headers: { ...(origin ? { Origin: origin } : {}), ...(rest.headers as Record<string, string> | undefined) } })
}
const post = (path: string, body: unknown, extra: Record<string, string> = {}, origin: string | null = ORIGIN) => req(path, { method: 'POST', body: JSON.stringify(body), origin: origin ?? undefined, headers: { 'CF-Connecting-IP': '1.2.3.4', ...extra } })
const run = (r: Request, env: Env = ENV) => handle(r, env)
const sent = (i: number) => JSON.parse(String(calls[i].init?.body))

describe('worker: عمومی', () => {
  it('CORS: مبدأ مجاز هدر می‌گیرد، ناشناس نه', async () => {
    const ok = await run(req('/api', { method: 'OPTIONS', origin: ORIGIN }))
    expect(ok.status).toBe(204)
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
    expect(ok.headers.get('Access-Control-Allow-Credentials')).toBeNull()
    expect((await run(req('/api', { method: 'OPTIONS', origin: 'https://evil.com' }))).headers.get('Access-Control-Allow-Origin')).toBeNull()
  })
  it('GET: فقط action مجاز و پارامتر مجاز؛ کلید به Apps Script می‌رود', async () => {
    const r = await run(req('/api?action=messages&limit=20&evil=1&k=hack', { origin: ORIGIN }))
    expect(r.status).toBe(200)
    const u = new URL(calls[0].url)
    expect(u.origin + u.pathname).toBe('https://script.google.com/macros/s/X/exec')
    expect(u.searchParams.get('k')).toBe('pk-secret')
    expect(u.searchParams.get('limit')).toBe('20')
    expect(u.searchParams.has('evil')).toBe(false)
    for (const a of ['adminMessages', 'addCause', 'confirmPayment', '']) {
      expect((await run(req(`/api?action=${a}`, { origin: ORIGIN }))).status, a).toBe(400)
    }
  })
  it('GET از مبدأ ناشناس ۴۰۳', async () => {
    expect((await run(req('/api?action=stats', { origin: 'https://evil.com' }))).status).toBe(403)
    expect(calls).toHaveLength(0)
  })
  it('POST: بدون Origin، action ممنوع یا بدنهٔ خراب رد می‌شود', async () => {
    expect((await run(post('/api', { action: 'postMessage' }, {}, null))).status).toBe(403)
    for (const a of ['addCause', 'adminModerate', 'confirmPayment', 'x']) expect((await run(post('/api', { action: a }))).status, a).toBe(400)
    expect((await run(req('/api', { method: 'POST', body: 'not json', origin: ORIGIN }))).status).toBe(400)
    expect((await run(post('/api', { action: 'postMessage', message: 'x'.repeat(20000) }))).status).toBe(413)
    expect(calls).toHaveLength(0)
  })
  it('POST: فیلدهای حساس پاک، کلید و هش IP اضافه (IP خام نمی‌رود)', async () => {
    await run(post('/api', { action: 'postMessage', clientId: 'c-12345678', message: 'سلام', adminToken: 'x', proxyKey: 'y', ipHash: 'z', secret: 's' }))
    const b = sent(0)
    expect(b).toMatchObject({ action: 'postMessage', clientId: 'c-12345678', message: 'سلام', proxyKey: 'pk-secret' })
    expect(b.adminToken).toBeUndefined()
    expect(b.secret).toBeUndefined()
    expect(b.ipHash).toMatch(/^[a-f0-9]{32}$/)
    expect(JSON.stringify(b)).not.toContain('1.2.3.4')
  })
  it('پاسخ غیر JSON Apps Script = ۵۰۲', async () => {
    reply = () => new Response('<html>login</html>')
    const r = await run(req('/api?action=stats', { origin: ORIGIN }))
    expect(r.status).toBe(502)
    expect((await r.json()).ok).toBe(false)
  })
  it('Turnstile: وقتی secret هست توکن لازم است؛ honeypot و بقیهٔ actionها معاف', async () => {
    const env = { ...ENV, TURNSTILE_SECRET: 'ts' }
    expect((await run(post('/api', { action: 'postMessage', message: 'سلام' }), env)).status).toBe(403)
    reply = (url) => new Response(JSON.stringify(url.includes('siteverify') ? { success: true } : { ok: true, data: null }))
    expect((await run(post('/api', { action: 'postMessage', message: 'سلام', turnstileToken: 'tok'.repeat(10) }), env)).status).toBe(200)
    expect(calls[calls.length - 1].url).toContain('script.google.com')
    expect(sent(calls.length - 1).turnstileToken).toBeUndefined()
    expect((await run(post('/api', { action: 'addSalavat', clientId: 'c-12345678' }), env)).status).toBe(200)
    reply = (url) => new Response(JSON.stringify(url.includes('siteverify') ? { success: false } : { ok: true }))
    expect((await run(post('/api', { action: 'postMessage', message: 'سلام', turnstileToken: 'tok'.repeat(10) }), env)).status).toBe(403)
  })
})

describe('worker: مدیر (Cloudflare Access)', () => {
  const adminReq = async (path: string, over: Record<string, unknown> = {}, init: RequestInit = {}, opts: { tamper?: boolean; noJwt?: boolean; hdr?: boolean; origin?: string } = {}) => {
    const { token, jwk } = await makeJwt(over, opts.tamper)
    reply = (url, i) => (url.includes('/cdn-cgi/access/certs') ? new Response(JSON.stringify({ keys: [jwk] })) : new Response(JSON.stringify({ ok: true, data: { echo: String(i?.body ?? '') } })))
    return req(path, { ...init, origin: opts.origin ?? ORIGIN, headers: { ...(opts.noJwt ? {} : { 'Cf-Access-Jwt-Assertion': token }), ...(opts.hdr === false ? {} : { 'X-Admin': '1' }), ...(init.headers as Record<string, string> | undefined) } })
  }

  it('بدون JWT یا JWT خراب/منقضی/aud اشتباه ⇒ ۴۰۱', async () => {
    expect((await run(await adminReq('/admin-api/whoami', {}, {}, { noJwt: true }))).status).toBe(401)
    expect((await run(await adminReq('/admin-api/whoami', {}, {}, { tamper: true }))).status).toBe(401)
    expect((await run(await adminReq('/admin-api/whoami', { exp: 1 }))).status).toBe(401)
    expect((await run(await adminReq('/admin-api/whoami', { aud: ['other'] }))).status).toBe(401)
    expect((await run(await adminReq('/admin-api/whoami', { iss: 'https://evil.cloudflareaccess.com' }))).status).toBe(401)
  })
  it('JWT معتبر: whoami (ایمیل کوچک‌شده)؛ ADMIN_EMAILS اعمال می‌شود', async () => {
    const r = await run(await adminReq('/admin-api/whoami'))
    expect(r.status).toBe(200)
    expect((await r.json()).data.email).toBe('admin@example.com')
    expect(r.headers.get('Access-Control-Allow-Credentials')).toBe('true')
    expect((await run(await adminReq('/admin-api/whoami'), { ...ENV, ADMIN_EMAILS: 'admin@example.com' })).status).toBe(200)
    expect((await run(await adminReq('/admin-api/whoami'), { ...ENV, ADMIN_EMAILS: 'other@example.com' })).status).toBe(403)
  })
  it('بدون X-Admin یا از مبدأ ناشناس ۴۰۳ (CSRF)', async () => {
    expect((await run(await adminReq('/admin-api/whoami', {}, {}, { hdr: false }))).status).toBe(403)
    expect((await run(await adminReq('/admin-api/whoami', {}, {}, { origin: 'https://evil.com' }))).status).toBe(403)
  })
  it('apps: ADMIN_TOKEN تزریق می‌شود، actionهای دیگر رد', async () => {
    const r = await run(await adminReq('/admin-api/apps', {}, { method: 'POST', body: JSON.stringify({ action: 'adminModerate', id: 'a', decision: 'approve', adminToken: 'client-fake' }) }))
    expect(r.status).toBe(200)
    const call = calls.find((c) => c.url.includes('script.google.com'))
    expect(JSON.parse(String(call?.init?.body))).toMatchObject({ adminToken: 'adm-secret', proxyKey: 'pk-secret', id: 'a' })
    expect((await run(await adminReq('/admin-api/apps', {}, { method: 'POST', body: JSON.stringify({ action: 'postMessage' }) }))).status).toBe(400)
  })
  it('GitHub: فقط ریپوی خودی و مسیرهای فهرست سفید؛ PAT تزریق می‌شود', async () => {
    const base = '/admin-api/gh/repos/PouriMoto/haramapp.ir'
    expect((await run(await adminReq(`${base}/contents/data/content.json?ref=main`))).status).toBe(200)
    const gh = calls.find((c) => c.url.startsWith('https://api.github.com/'))
    expect(gh?.url).toBe('https://api.github.com/repos/PouriMoto/haramapp.ir/contents/data/content.json?ref=main')
    expect((gh?.init?.headers as Record<string, string>).Authorization).toBe('Bearer ghp_secret')
    expect((await run(await adminReq(`${base}/git/refs/heads/main`, {}, { method: 'PATCH', body: '{}' }))).status).toBe(200)
    expect((await run(await adminReq(`${base}/git/blobs`, {}, { method: 'POST', body: '{}' }))).status).toBe(200)
    for (const [p, m] of [
      ['/admin-api/gh/repos/evil/repo/contents/x', 'GET'],
      [`${base}/contents/x`, 'DELETE'],
      [`${base}/git/refs/heads/main`, 'DELETE'],
      [`${base}/collaborators`, 'GET'],
      [`${base}/contents/../../../user`, 'GET'],
      [`${base}-evil/contents/x`, 'GET'],
    ] as const) expect((await run(await adminReq(p, {}, { method: m }))).status, `${m} ${p}`).toBe(403)
  })
  it('login فقط به مبدأ مجاز برمی‌گرداند (بدون open redirect)', async () => {
    const good = await run(await adminReq(`/admin-api/login?return=${encodeURIComponent('https://haramapp.ir/admin')}`, {}, {}, { hdr: false }))
    expect(good.status).toBe(302)
    expect(good.headers.get('Location')).toBe('https://haramapp.ir/admin')
    const bad = await run(await adminReq(`/admin-api/login?return=${encodeURIComponent('https://evil.com/x')}`, {}, {}, { hdr: false }))
    expect(bad.headers.get('Location')).toBe('https://haramapp.ir/admin')
  })
  it('پیکربندی ناقص خطای ۵۰۰ می‌دهد نه عبور', async () => {
    const r = await run(await adminReq('/admin-api/whoami'), { ...ENV, ACCESS_AUD: undefined })
    expect(r.status).toBe(500)
  })
})
