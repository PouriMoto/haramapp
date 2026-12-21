import { Link } from 'react-router-dom'
import { Cover } from '../../components/Cover'
import { HItem, HScroller } from '../../components/HScroller'
import type { Artist } from '../../content/artists'

export function ArtistAvatar({ artist, size = 72 }: { artist: Pick<Artist, 'name' | 'image'>; size?: number }) {
  const initial = [...artist.name.replace(/^(حاج|سید|استاد|دکتر)\s+/u, '')][0] ?? '؟'
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      <Cover src={artist.image} fallback={<span aria-hidden>{initial}</span>} />
    </span>
  )
}

/** ردیف افقی مداحان (آواتار گرد + نام + تعداد) */
export function ArtistRail({ artists, base = '/music', moreTo, limit }: { artists: readonly Artist[]; base?: string; moreTo?: string; limit?: number }) {
  if (artists.length === 0) return null
  return (
    <HScroller label="مداحان" moreTo={moreTo}>
      {(limit ? artists.slice(0, limit) : artists).map((a) => (
        <HItem key={a.id} className="hs__item--artist">
          <Link to={`${base}?artist=${encodeURIComponent(a.id)}`} className="artist-chip">
            <ArtistAvatar artist={a} />
            <strong>{a.name}</strong>
            <small>{a.count.toLocaleString('fa-IR')} نوا</small>
          </Link>
        </HItem>
      ))}
    </HScroller>
  )
}
