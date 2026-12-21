import { useEffect } from 'react'

/** صفحه از نتایج موتور جست‌وجو دور می‌ماند (meta robots) تا وقتی کاربر آن را ترک کند. */
export function useNoIndex(): void {
  useEffect(() => {
    const m = document.createElement('meta')
    m.name = 'robots'
    m.content = 'noindex, nofollow'
    document.head.appendChild(m)
    return () => { m.remove() }
  }, [])
}
