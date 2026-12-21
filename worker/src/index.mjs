/**
 * Cloudflare Worker حرم عشق — واسطهٔ امن بین اپ و Apps Script/GitHub.
 *  • /api              : پروکسی عمومی (فهرست سفید action، بررسی Origin، Turnstile اختیاری، کلید PROXY_KEY، کش لبه)
 *  • /admin-api/*      : مدیریت؛ فقط با JWT معتبر Cloudflare Access (ایمیل مجاز). ADMIN_TOKEN و GitHub PAT فقط اینجا هستند.
 * رازها فقط Secret خود Worker‌اند (wrangler secret put …) و هرگز در ریپو یا کلاینت نمی‌آیند. راهنما: docs/SECURITY_SETUP.md
 */

const PUBLIC_GET_TTL = { messages: 10, stats: 10, causes: 60, cause: 60, helpTotal: 60, config: 30 } // ثانیه؛ بقیه (myPayments) کش نمی‌شوند
const PUBLIC_GET = new Set([...Object.keys(PUBLIC_GET_TTL), 'myPayments'])
const GET_PARAMS = ['action', 'cursor', 'limit', 'q', 'id', 'clientId']
const PUBLIC_POST = new Set(['postMessage', 'addSalavat', 'startPayment'])
const ADMIN_APPS = new Set(['adminMessages', 'adminModerate', 'addCause'])
const MAX_PUBLIC_BODY = 16 * 1024
const MAX_ADMIN_BODY = 12 * 1024 * 1024 // commit تصویر base64
const JWKS_TTL_MS = 60 * 60 * 1000

export class HttpError extends Error {
  constructor(status, message, code = 'server') {
    super(message)
    this.status = status
    this.code = code
  }
}

const list = (s) => String(s ?? '').split(',').map((x) => x.trim().replace(/\/+$/, '')).filter(Boolean)

const json = (status, obj, headers = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } })

/** قالب پاسخ خطا مثل Apps Script تا کلاینت بدون تغییر بفهمد */
const fail = (status, message, code = 'server') => json(status, { ok: false, code, error: message })

function corsFor(origin, allowed, admin) {
  if (!origin || !allowed.includes(origin)) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
    'Access-Control-Allow-Headers': admin ? 'Content-Type, X-Admin, Accept, X-GitHub-Api-Version' : 'Content-Type',
    'Access-Control-Max-Age': '600',
    ...(admin ? { 'Access-Control-Allow-Credentials': 'true' } : {}),
    Vary: 'Origin',
  }
}

const withHeaders = (res, h) => {
  const out = new Response(res.body, res)
  for (const [k, v] of Object.entries(h)) out.headers.set(k, v)
  return out
}

async function sha256Hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function readJson(req, max) {
  const len = Number(req.headers.get('Content-Length') ?? 0)
  if (len > max) throw new HttpError(413, 'حجم درخواست زیاد است', 'validation')
  const text = await req.text()
  if (text.length > max) throw new HttpError(413, 'حجم درخواست زیاد است', 'validation')
  try {
    const b = JSON.parse(text)
    if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Error('shape')
    return b
  } catch { throw new HttpError(400, 'بدنه نامعتبر', 'validation') }
}

/** پاسخ Apps Script → همان envelope؛ هر چیز غیر JSON = ۵۰۲ */
async function appsResponse(res) {
  const text = await res.text()
  try { JSON.parse(text) } catch { return fail(502, 'پاسخ سرور نامعتبر است') }
  return new Response(text, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })
}

function needEnv(env, names) {
  for (const n of names) if (!env[n]) throw new HttpError(500, `پیکربندی Worker ناقص است (${n})`)
}

async function appsGet(env, params) {
  const u = new URL(env.APPS_SCRIPT_URL)
  for (const [k, v] of params) u.searchParams.set(k, v)
  if (env.PROXY_KEY) u.searchParams.set('k', env.PROXY_KEY)
  return appsResponse(await fetch(u, { redirect: 'follow' }))
}

async function appsPost(env, body) {
  const payload = { ...body, ...(env.PROXY_KEY ? { proxyKey: env.PROXY_KEY } : {}) }
  return appsResponse(await fetch(env.APPS_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), redirect: 'follow' }))
}

async function verifyTurnstile(env, token, ip) {
  if (typeof token !== 'string' || token.length < 10 || token.length > 4096) throw new HttpError(403, 'تأیید امنیتی انجام نشد؛ صفحه را تازه کنید', 'validation')
  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token })
  if (ip) form.set('remoteip', ip)
  let ok = false
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })
    ok = (await r.json()).success === true
  } catch { throw new HttpError(503, 'بررسی امنیتی در دسترس نیست؛ کمی بعد تلاش کنید') }
  if (!ok) throw new HttpError(403, 'تأیید امنیتی ناموفق بود؛ دوباره تلاش کنید', 'validation')
}

/* ---------------- API عمومی ---------------- */

async function publicApi(req, url, env, ctx, origin, allowed) {
  needEnv(env, ['APPS_SCRIPT_URL'])
  if (origin && !allowed.includes(origin)) throw new HttpError(403, 'مبدأ مجاز نیست')

  if (req.method === 'GET') {
    const action = url.searchParams.get('action') ?? ''
    if (!PUBLIC_GET.has(action)) throw new HttpError(400, 'action نامعتبر', 'validation')
    const params = GET_PARAMS.filter((k) => url.searchParams.has(k)).sort().map((k) => [k, String(url.searchParams.get(k)).slice(0, 200)])
    const ttl = PUBLIC_GET_TTL[action] ?? 0
    const cache = ttl && typeof caches !== 'undefined' ? caches.default : null
    const key = new Request(`https://cache.invalid/api?${new URLSearchParams(params)}`)
    if (cache) {
      const hit = await cache.match(key)
      if (hit) return hit
    }
    const res = await appsGet(env, params)
    if (cache && res.status === 200) {
      const copy = res.clone()
      let okBody = false
      try { okBody = (await copy.clone().json()).ok === true } catch { /* بدنهٔ نامعتبر کش نمی‌شود */ }
      if (okBody) {
        const stored = withHeaders(copy, { 'Cache-Control': `public, max-age=${ttl}` })
        ctx.waitUntil?.(cache.put(key, stored))
      }
    }
    return res
  }

  if (req.method === 'POST') {
    // مرورگر همیشه Origin می‌فرستد؛ نبودنش = اسکریپت/ابزار خارجی
    if (!origin) throw new HttpError(403, 'مبدأ مجاز نیست')
    const b = await readJson(req, MAX_PUBLIC_BODY)
    if (!PUBLIC_POST.has(b.action)) throw new HttpError(400, 'action نامعتبر', 'validation')
    const ip = req.headers.get('CF-Connecting-IP') ?? ''
    if (b.action === 'postMessage' && env.TURNSTILE_SECRET && !b.website) await verifyTurnstile(env, b.turnstileToken, ip)
    const clean = { ...b }
    for (const k of ['turnstileToken', 'adminToken', 'proxyKey', 'ipHash', 'secret']) delete clean[k]
    if (ip) clean.ipHash = (await sha256Hex(`${env.IP_SALT ?? ''}|${ip}`)).slice(0, 32)
    return appsPost(env, clean)
  }
  throw new HttpError(405, 'متد مجاز نیست', 'validation')
}

/* ---------------- Cloudflare Access ---------------- */

const b64uBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0))
const b64uJson = (s) => JSON.parse(new TextDecoder().decode(b64uBytes(s)))

let jwksCache = { team: '', at: 0, keys: [] }
export function resetJwksCache() { jwksCache = { team: '', at: 0, keys: [] } }

async function getJwks(team, force = false) {
  if (!force && jwksCache.team === team && Date.now() - jwksCache.at < JWKS_TTL_MS) return jwksCache.keys
  const r = await fetch(`https://${team}/cdn-cgi/access/certs`)
  if (!r.ok) throw new HttpError(503, 'کلیدهای Access در دسترس نیست')
  const keys = (await r.json()).keys ?? []
  jwksCache = { team, at: Date.now(), keys }
  return keys
}

/** JWT را بررسی و claims را برمی‌گرداند؛ هر مشکلی ⇒ ۴۰۱. (دفاع در عمق: حتی اگر مسیر از Access بیرون ماند، بدون JWT معتبر کار نمی‌کند.) */
export async function verifyAccess(req, env) {
  needEnv(env, ['ACCESS_TEAM_DOMAIN', 'ACCESS_AUD'])
  const token = req.headers.get('Cf-Access-Jwt-Assertion') ?? ''
  const parts = token.split('.')
  if (parts.length !== 3) throw new HttpError(401, 'ورود لازم است')
  let header, claims
  try { header = b64uJson(parts[0]); claims = b64uJson(parts[1]) } catch { throw new HttpError(401, 'ورود لازم است') }
  if (header.alg !== 'RS256' || !header.kid) throw new HttpError(401, 'ورود لازم است')
  const team = env.ACCESS_TEAM_DOMAIN
  let jwk = (await getJwks(team)).find((k) => k.kid === header.kid)
  if (!jwk) jwk = (await getJwks(team, true)).find((k) => k.kid === header.kid) // چرخش کلید
  if (!jwk) throw new HttpError(401, 'ورود لازم است')
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64uBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`))
  const now = Math.floor(Date.now() / 1000)
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  if (!ok || claims.iss !== `https://${team}` || !aud.includes(env.ACCESS_AUD) || !(claims.exp > now) || (claims.nbf && claims.nbf > now + 60)) {
    throw new HttpError(401, 'ورود لازم است')
  }
  const email = String(claims.email ?? '').toLowerCase()
  const emails = list(env.ADMIN_EMAILS).map((e) => e.toLowerCase())
  if (emails.length && !emails.includes(email)) throw new HttpError(403, 'این حساب مجاز نیست')
  return { email }
}

/* ---------------- API مدیر ---------------- */

const GH_ALLOWED = [
  [/^$/, ['GET']],
  [/^\/contents\/.+$/, ['GET']],
  [/^\/commits$/, ['GET']],
  [/^\/actions\/runs$/, ['GET']],
  [/^\/git\/ref\/heads\/.+$/, ['GET']],
  [/^\/git\/commits\/[0-9a-f]{7,40}$/, ['GET']],
  [/^\/git\/(blobs|trees|commits)$/, ['POST']],
  [/^\/git\/refs\/heads\/.+$/, ['PATCH']],
]

async function githubProxy(req, url, env) {
  needEnv(env, ['GITHUB_PAT', 'GITHUB_REPO'])
  const prefix = '/admin-api/gh/repos/'
  const rest = url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) : ''
  const repo = String(env.GITHUB_REPO)
  if (rest !== repo && !rest.startsWith(`${repo}/`)) throw new HttpError(403, 'مسیر مجاز نیست')
  const sub = rest.slice(repo.length)
  if (sub.includes('..') || sub.includes('//')) throw new HttpError(403, 'مسیر مجاز نیست')
  const rule = GH_ALLOWED.find(([re]) => re.test(sub))
  if (!rule || !rule[1].includes(req.method)) throw new HttpError(403, 'عملیات مجاز نیست')
  const body = req.method === 'GET' ? undefined : await req.text()
  if (body && body.length > MAX_ADMIN_BODY) throw new HttpError(413, 'حجم درخواست زیاد است', 'validation')
  const res = await fetch(`https://api.github.com/repos/${repo}${sub}${url.search}`, {
    method: req.method,
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: `Bearer ${env.GITHUB_PAT}`,
      'User-Agent': 'haram-worker',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body,
  })
  return new Response(res.body, { status: res.status, headers: { 'Content-Type': res.headers.get('Content-Type') ?? 'application/json', 'Cache-Control': 'no-store' } })
}

async function adminApi(req, url, env, origin, allowed) {
  const claims = await verifyAccess(req, env)
  if (url.pathname === '/admin-api/login' && req.method === 'GET') {
    // فقط به مبدأ مجاز برمی‌گردد (جلوی open redirect)
    const want = url.searchParams.get('return') ?? ''
    let dest = `${allowed[0] ?? ''}/admin`
    try { const r = new URL(want); if (allowed.includes(r.origin)) dest = r.href } catch { /* مقصد پیش‌فرض */ }
    return new Response(null, { status: 302, headers: { Location: dest, 'Cache-Control': 'no-store' } })
  }
  // درخواست‌های داده: Origin مجاز + هدر سفارشی (مرورگر برایش preflight می‌فرستد ⇒ فرم سایت دیگر نمی‌تواند)
  if (!origin || !allowed.includes(origin) || req.headers.get('X-Admin') !== '1') throw new HttpError(403, 'مبدأ مجاز نیست')
  if (url.pathname === '/admin-api/whoami' && req.method === 'GET') return json(200, { ok: true, data: { email: claims.email } })
  if (url.pathname === '/admin-api/apps' && req.method === 'POST') {
    needEnv(env, ['APPS_SCRIPT_URL', 'ADMIN_TOKEN'])
    const b = await readJson(req, MAX_PUBLIC_BODY)
    if (!ADMIN_APPS.has(b.action)) throw new HttpError(400, 'action نامعتبر', 'validation')
    const clean = { ...b }
    delete clean.proxyKey
    return appsPost(env, { ...clean, adminToken: env.ADMIN_TOKEN })
  }
  if (url.pathname.startsWith('/admin-api/gh/')) return githubProxy(req, url, env)
  throw new HttpError(404, 'پیدا نشد', 'not_found')
}

/* ---------------- ورودی ---------------- */

export async function handle(req, env, ctx = {}) {
  const url = new URL(req.url)
  const origin = req.headers.get('Origin') ?? ''
  const allowed = list(env.ALLOWED_ORIGINS)
  const isAdmin = url.pathname.startsWith('/admin-api/')
  const cors = corsFor(origin, allowed, isAdmin)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  try {
    let res
    if (url.pathname === '/api') res = await publicApi(req, url, env, ctx, origin, allowed)
    else if (isAdmin) res = await adminApi(req, url, env, origin, allowed)
    else if (url.pathname === '/health') res = json(200, { ok: true })
    else res = fail(404, 'پیدا نشد', 'not_found')
    return withHeaders(res, cors)
  } catch (e) {
    if (e instanceof HttpError) return withHeaders(fail(e.status, e.message, e.code), cors)
    console.error(e)
    return withHeaders(fail(500, 'خطای سرور'), cors)
  }
}

export default { fetch: (req, env, ctx) => handle(req, env, ctx) }
