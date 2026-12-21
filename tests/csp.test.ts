import { describe, expect, it } from 'vitest'
import { buildCsp } from '../scripts/lib/csp.mjs'

describe('buildCsp', () => {
  const csp = buildCsp({ apiUrl: 'https://api.haramapp.ir/api', appsScriptUrl: 'https://script.google.com/macros/s/X/exec' })
  it('پایه: همه‌چیز self، object-src none، بدون unsafe-eval', () => {
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("script-src 'self'")
    expect(csp).not.toContain('unsafe-eval')
    expect(csp.match(/script-src [^;]*/)?.[0]).not.toContain('unsafe-inline')
  })
  it('connect-src: مبدأ Worker و Apps Script و GitHub؛ بدون Turnstile بدون cloudflare', () => {
    const c = csp.match(/connect-src [^;]*/)?.[0] ?? ''
    for (const o of ['https://api.haramapp.ir', 'https://script.google.com', 'https://script.googleusercontent.com', 'https://api.github.com']) expect(c).toContain(o)
    expect(csp).not.toContain('challenges.cloudflare.com')
  })
  it('با Turnstile مبدأ Cloudflare به script/connect/frame اضافه می‌شود', () => {
    const t = buildCsp({ turnstileSiteKey: '0x4AAA' })
    expect(t.match(/script-src [^;]*/)?.[0]).toContain('https://challenges.cloudflare.com')
    expect(t.match(/frame-src [^;]*/)?.[0]).toContain('https://challenges.cloudflare.com')
  })
  it('آپارات برای ویدیو مجاز است', () => {
    expect(csp.match(/frame-src [^;]*/)?.[0]).toContain('https://www.aparat.com')
  })
})
