import { useState, type ReactNode } from 'react'

/** تصویر با جایگزین: لینک‌های بیرونی (hotlink) گاهی خراب می‌شوند؛ به‌جای آیکن شکستهٔ مرورگر، جایگزین نشان می‌دهیم. */
export function Cover({ src, fallback }: { src?: string; fallback: ReactNode }) {
  const [bad, setBad] = useState(false)
  if (!src || bad) return <>{fallback}</>
  return <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} />
}
