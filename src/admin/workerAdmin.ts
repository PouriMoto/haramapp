/**
 * ورود امن مدیر از طریق Cloudflare Worker + Access (بدون توکن روی گوشی).
 * مرورگر با کوکی Access به api.<دامنه>/admin-api می‌رود؛ Worker JWT را راستی‌آزمایی می‌کند و خودش
 * GitHub PAT و ADMIN_TOKEN را (از Secretهای خود) اضافه می‌کند. هیچ رازی در کلاینت نیست.
 * سرور: worker/src/index.mjs — راه‌اندازی: docs/SECURITY_SETUP.md
 */
type Fetch = typeof fetch

const GH = 'https://api.github.com/'

/** fetch برای createGithub: آدرس GitHub را به /admin-api/gh بازنویسی می‌کند، کوکی می‌فرستد و Authorization را حذف می‌کند. */
export function workerFetch(base: string, f: Fetch = (...a) => fetch(...a)): Fetch {
  return (input, init = {}) => {
    const url = String(input)
    if (!url.startsWith(GH)) throw new Error('فقط api.github.com از طریق Worker مجاز است')
    const headers = { ...(init.headers as Record<string, string> | undefined) }
    for (const k of Object.keys(headers)) if (k.toLowerCase() === 'authorization') delete headers[k]
    return f(`${base}/admin-api/gh/${url.slice(GH.length)}`, { ...init, headers: { ...headers, 'X-Admin': '1' }, credentials: 'include' })
  }
}

/** ورود Access معتبر است؟ (۲۰۰ = بله؛ هر چیز دیگر یا خطای شبکه/CORS = نه) */
export async function probeWorker(base: string, f: Fetch = (...a) => fetch(...a)): Promise<{ email: string } | null> {
  try {
    const res = await f(`${base}/admin-api/whoami`, { credentials: 'include', headers: { 'X-Admin': '1' }, cache: 'no-store', redirect: 'manual' })
    if (!res.ok) return null
    const j = (await res.json()) as { ok?: boolean; data?: { email?: string } }
    return j.ok && j.data?.email ? { email: j.data.email } : null
  } catch { return null }
}

/** صفحهٔ ورود Access (ناوبری سطح‌بالا؛ بعد از ورود Worker به همین صفحه برمی‌گرداند) */
export const loginUrl = (base: string, returnTo: string): string => `${base}/admin-api/login?return=${encodeURIComponent(returnTo)}`
