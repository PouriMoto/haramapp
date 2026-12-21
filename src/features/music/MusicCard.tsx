import { memo } from 'react'
import { Cover } from '../../components/Cover'
import { HItem } from '../../components/HScroller'
import { IconMusic } from '../../components/icons'
import type { Music } from '../../content/types'
import { FavButton } from '../favorites/FavButton'
import { usePlayer, type Track } from '../player/context'
import { DownloadButton } from '../player/DownloadButton'
import { PlayButton } from '../player/PlayButton'

/** کارت کوچک نوا برای ردیف افقی: لمس کارت = پخش؛ قلب و ذخیره زیر آن. */
export const MusicCard = memo(function MusicCard({ music, track, queue, fav = true }: { music: Music; track: Track; queue: readonly Track[]; fav?: boolean }) {
  const { current, playing, play } = usePlayer()
  const active = current?.id === track.id
  return (
    <HItem className={active ? 'hcard hcard--on' : 'hcard'}>
      <button type="button" className="hcard__main" onClick={() => play(track, queue)} aria-label={`${active && playing ? 'توقف' : 'پخش'} ${music.title}`}>
        <span className="hcard__img"><Cover src={track.cover} fallback={<span className="hcard__ph hcard__ph--music"><IconMusic size={34} aria-hidden /></span>} /></span>
        <strong className="hcard__t">{music.title}</strong>
        <span className="hcard__s">{music.artist || 'نوای معنوی'}</span>
      </button>
      <div className="hcard__tools">
        {fav && <FavButton id={track.id} title={music.title} />}
        <DownloadButton track={track} title={music.title} />
        <PlayButton track={track} title={music.title} queue={queue} />
      </div>
    </HItem>
  )
})
