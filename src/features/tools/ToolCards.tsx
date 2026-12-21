import { Link } from 'react-router-dom'
import { IconBroadcast, IconExternalLink } from '../../components/icons'
import { resolveMedia, useManifest } from '../../content/hooks'
import type { HomeLink } from '../../content/types'

interface Props {
  onPick?: () => void
  /** فقط این آیکن‌ها (مثلاً ['quran']) */
  only?: HomeLink['icon'][]
  /** این آیکن‌ها نشان داده نشوند */
  skip?: HomeLink['icon'][]
  /** کارت پخش زنده نشان داده شود؟ (پیش‌فرض بله) */
  live?: boolean
  large?: boolean
}

/** کارت‌های ابزار (استخاره، فال، قرآن نئون، پخش زنده) — صفحهٔ اصلی و «بیشتر» */
export function ToolCards({ onPick, only, skip, live = true, large = false }: Props) {
  const m = useManifest()
  const links = (m.data?.links ?? []).filter((l) => (!only || only.includes(l.icon)) && !skip?.includes(l.icon))
  const hasLive = live && !only && (m.data?.streams.length ?? 0) > 0
  if (links.length === 0 && !hasLive) return null
  return (
    <div className={large ? 'tool-grid tool-grid--lg' : 'tool-grid'}>
      {links.map((l) => {
        const inner = (
          <>
            {l.image ? <img src={resolveMedia(l.image)} alt="" width={large ? 72 : 56} height={large ? 72 : 56} loading="lazy" /> : <span className="tool-card__ph" />}
            <span className="tool-card__t"><strong>{l.title}</strong>{l.subtitle && <small>{l.subtitle}</small>}</span>
            {!l.embed && <IconExternalLink size={16} aria-hidden />}
          </>
        )
        return l.embed
          ? <Link key={l.id} to={`/site/${l.id}`} className={`tool-card tool-card--${l.icon}`} onClick={onPick}>{inner}</Link>
          : <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className={`tool-card tool-card--${l.icon}`} onClick={onPick}>{inner}</a>
      })}
      {hasLive && (
        <Link to="/live" className="tool-card tool-card--live" onClick={onPick}>
          <span className="tool-card__ph"><IconBroadcast size={30} aria-hidden /></span>
          <span className="tool-card__t"><strong>پخش زندهٔ حرم</strong><small>{(m.data?.streams ?? []).map((x) => x.title.replace(/^پخش زندهٔ\s+/, '').replace(/\s*\(.*$/, '').replace(/^حرم\s+/, '')).join(' · ')}</small></span>
        </Link>
      )}
    </div>
  )
}
