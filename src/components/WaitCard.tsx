import { useEffect, useState } from 'react'
import { WAIT_QUOTES } from '../content/waitQuotes'

/** true می‌شود فقط اگر `on` بیش از `ms` طول بکشد (انتظارهای کوتاه هیچ‌چیز نشان نمی‌دهند) */
export function useDelayed(on: boolean, ms = 700): boolean {
  const [v, setV] = useState(false)
  useEffect(() => {
    if (!on) { const t = setTimeout(() => setV(false), 0); return () => clearTimeout(t) }
    const t = setTimeout(() => setV(true), ms)
    return () => clearTimeout(t)
  }, [on, ms])
  return on && v
}

/** کارت انتظار: یک حکمت از نهج‌البلاغه + چرخندهٔ ملایم */
export function WaitCard({ overlay = false }: { overlay?: boolean }) {
  const [q] = useState(() => WAIT_QUOTES[Math.floor(Math.random() * WAIT_QUOTES.length)])
  return (
    <div className={overlay ? 'wait wait--overlay' : 'wait'} role="status" aria-live="polite">
      <div className="wait__card">
        <span className="wait__spin" aria-hidden />
        {q && <><p className="wait__t">«{q.t}»</p><small>{q.r}</small></>}
        <small className="wait__s">در حال بارگذاری…</small>
      </div>
    </div>
  )
}
