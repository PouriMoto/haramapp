import { useCallback, useEffect, useRef, useState } from 'react'
import { env } from '../../config/env'

interface TurnstileApi {
  render(el: HTMLElement, opts: Record<string, unknown>): string
  reset(id: string): void
  remove(id: string): void
}
declare global { interface Window { turnstile?: TurnstileApi } }

let loading: Promise<void> | null = null
function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => { loading = null; s.remove(); reject(new Error('turnstile')) }
    document.head.appendChild(s)
  })
  return loading
}

export type TurnstileStatus = 'off' | 'loading' | 'ready' | 'failed'

/**
 * کپچای اختیاری Cloudflare Turnstile. فقط اگر `turnstileSiteKey` در data/site.json پر باشد فعال است.
 * `ref` را به یک div بدهید؛ `token` تک‌مصرف است و بعد از هر ارسال باید `reset()` شود.
 */
export function useTurnstile(active: boolean) {
  const siteKey = env.turnstileSiteKey
  const ref = useRef<HTMLDivElement | null>(null)
  const widget = useRef<string | null>(null)
  const [token, setToken] = useState('')
  const [status, setStatus] = useState<TurnstileStatus>(siteKey ? 'loading' : 'off')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!siteKey || !active) return
    let alive = true
    setStatus('loading')
    setToken('')
    loadScript().then(() => {
      if (!alive || !ref.current || !window.turnstile) return
      widget.current = window.turnstile.render(ref.current, {
        sitekey: siteKey,
        language: 'fa',
        callback: (t: string) => { setToken(t); setStatus('ready') },
        'expired-callback': () => setToken(''),
        'error-callback': () => { setToken(''); setStatus('failed') },
      })
    }).catch(() => { if (alive) setStatus('failed') })
    return () => {
      alive = false
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current)
      widget.current = null
    }
  }, [siteKey, active, attempt])

  const reset = useCallback(() => {
    setToken('')
    if (widget.current && window.turnstile) window.turnstile.reset(widget.current)
  }, [])

  return { enabled: !!siteKey, ref, token, status, reset, retry: () => setAttempt((n) => n + 1) }
}
