import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconChevronLeft } from './icons'

/**
 * ردیف افقی با اسکرول لمسی (scroll-snap). در RTL از راست شروع می‌شود و انتهای ردیف (چپ) کارت «همه ←» است.
 * فرزندان باید `<HItem>` باشند تا role=listitem و اندازهٔ ثابت داشته باشند.
 */
export function HScroller({ label, children, moreTo, moreLabel = 'همه' }: { label: string; children: ReactNode; moreTo?: string; moreLabel?: string }) {
  return (
    <div className="hs" role="list" aria-label={label}>
      {children}
      {moreTo && (
        <Link to={moreTo} className="hs__more" role="listitem" aria-label={`${moreLabel} ${label}`}>
          <span className="hs__more-i"><IconChevronLeft size={24} aria-hidden /></span>
          <span>{moreLabel}</span>
        </Link>
      )}
    </div>
  )
}

export function HItem({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`hs__item ${className}`.trim()} role="listitem">{children}</div>
}
