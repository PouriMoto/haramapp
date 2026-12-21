import { memo } from 'react'
import { Cover } from '../../components/Cover'
import { HItem } from '../../components/HScroller'
import { IconExternalLink, IconPlayerPlayFilled } from '../../components/icons'
import { resolveMedia } from '../../content/hooks'
import type { VideoItem } from '../../content/types'
import { FavButton } from '../favorites/FavButton'

/** کارت ویدیو برای ردیف افقی: لمس کارت = باز شدن پنجرهٔ پخش. */
export const VideoTile = memo(function VideoTile({ video, onPlay }: { video: VideoItem; onPlay(v: VideoItem): void }) {
  return (
    <HItem className="hcard hcard--video">
      <button type="button" className="hcard__main" onClick={() => onPlay(video)} aria-label={`پخش ویدیو ${video.title}`}>
        <span className="hcard__img hcard__img--wide">
          <Cover src={video.poster ? resolveMedia(video.poster) : undefined} fallback={<span className="hcard__ph hcard__ph--video" />} />
          <span className="video__play video__play--sm"><IconPlayerPlayFilled size={22} aria-hidden /></span>
        </span>
        <strong className="hcard__t">{video.title}</strong>
      </button>
      <div className="hcard__tools">
        <FavButton id={`video:${video.id}`} title={video.title} />
        <a href={`https://www.aparat.com/v/${video.aparat}`} target="_blank" rel="noopener noreferrer" className="row__fav" aria-label="باز کردن در آپارات"><IconExternalLink size={19} aria-hidden /></a>
      </div>
    </HItem>
  )
})
