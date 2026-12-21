// Content-Security-Policy سایت (به‌صورت <meta> چون GitHub Pages هدر سفارشی نمی‌دهد). فقط وقتی data/site.json → "csp": true باشد
// و فقط در build اعمال می‌شود (dev به inline اسکریپت react-refresh نیاز دارد). مبدأهای مجاز از خود site.json ساخته می‌شوند.
const originOf = (u) => { try { return new URL(u).origin } catch { return '' } }

export function buildCsp(site = {}) {
  const turnstile = site.turnstileSiteKey ? ['https://challenges.cloudflare.com'] : []
  const connect = [...new Set(["'self'", originOf(site.apiUrl), originOf(site.appsScriptUrl), 'https://script.googleusercontent.com', 'https://api.github.com', 'https://newlive.nasimrezvan.com', 'https://stream.alkafeel.net', 'https://live.aljawadain.org', ...turnstile].filter(Boolean))]
  const d = {
    'default-src': ["'self'"],
    'script-src': ["'self'", ...turnstile],
    'style-src': ["'self'", "'unsafe-inline'"], // React style={{}} و کتابخانه‌ها
    'img-src': ["'self'", 'data:', 'blob:', 'https:'], // کاور/بنر از میزبان‌های بیرونی (hotlink)
    'media-src': ["'self'", 'blob:', 'https:'], // صوت از allowedHosts
    'font-src': ["'self'", 'data:'],
    'connect-src': connect,
    'frame-src': ['https://www.aparat.com', 'https://aparat.com', 'https://quran.makarem.ir', 'https://www.fardayetaze.ir', 'https://www.hafez.it', ...turnstile],
    'manifest-src': ["'self'"],
    'worker-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  }
  return Object.entries(d).map(([k, v]) => `${k} ${v.join(' ')}`).join('; ')
}
