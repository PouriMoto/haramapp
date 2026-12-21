import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { IconChevronRight, IconExternalLink } from '../../components/icons'
import { ListState } from '../../components/ListState'
import { NotFoundPage } from '../../components/NotFoundPage'
import { useManifest } from '../../content/hooks'
import { useNoIndex } from '../../lib/useNoIndex'

/** سایت بیرونی (استخاره/فال) داخل اپ در iframe؛ همیشه دکمهٔ «باز کردن در مرورگر» هم هست (اگر سایت اجازهٔ نمایش نداد). */
export function SitePage() {
  useNoIndex()
  const { id } = useParams()
  const m = useManifest()
  const link = m.data?.links.find((l) => l.id === id && l.embed)
  const [alt, setAlt] = useState(false)
  const [loaded, setLoaded] = useState(false)
  if (m.isPending || m.isError) return <section><ListState loading={m.isPending} error={m.isError} empty={false} emptyText="" onRetry={() => void m.refetch()}>{null}</ListState></section>
  if (!link) return <NotFoundPage />
  const src = alt && link.fallbackUrl ? link.fallbackUrl : link.url
  return (
    <section className="site-page">
      <Link to="/" className="back-link"><IconChevronRight size={18} aria-hidden /> بازگشت</Link>
      <h2 className="page-title">{link.title}</h2>
      {link.subtitle && <p className="muted">{link.subtitle}</p>}
      <div className="site-frame">
        {!loaded && <p className="site-frame__wait">در حال بارگذاری سایت…</p>}
        <iframe key={src} title={link.title} src={src} onLoad={() => setLoaded(true)} loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-forms allow-same-origin allow-popups" />
      </div>
      <div className="site-actions">
        <a className="btn btn--outline btn--icon" href={src} target="_blank" rel="noopener noreferrer"><IconExternalLink size={16} aria-hidden /> باز کردن در مرورگر</a>
        {link.fallbackUrl && <button type="button" className="btn btn--outline" onClick={() => { setLoaded(false); setAlt(!alt) }}>{alt ? 'منبع اصلی' : 'اگر باز نشد: منبع دیگر'}</button>}
      </div>
      <p className="muted site-note">این سایت متعلق به ناشر خودش است و داخل برنامه نمایش داده می‌شود. اگر صفحه خالی ماند، «باز کردن در مرورگر» را بزنید.</p>
    </section>
  )
}
