import { Cover } from '../../components/Cover'
import { IconMusic } from '../../components/icons'
import { memo } from 'react'
import type { Music } from '../../content/types'
import { DownloadButton } from '../player/DownloadButton'
import { FavButton } from '../favorites/FavButton'
import { usePlayer, type Track } from '../player/context'
import { PlayButton } from '../player/PlayButton'

interface Props { music: Music; queue: readonly Track[]; track: Track; fav?: boolean }

export const MusicRow = memo(function MusicRow({ music, track, queue, fav = true }: Props) {
  const { current, playing, play } = usePlayer()
  const active = current?.id === track.id
  return (
    <li className={active ? 'row row--active' : 'row'}>
      <button type="button" className="row__main" onClick={() => play(track, queue)} aria-label={`${active && playing ? 'توقف' : 'پخش'} ${music.title}`}>
        <span className="row__cover">
          <Cover src={track.cover} fallback={<IconMusic size={22} aria-hidden />} />
        </span>
        <span className="row__text">
          <strong>{music.title}</strong>
          {music.artist && <span>{music.artist}</span>}
        </span>
      </button>
      <DownloadButton track={track} title={music.title} />
      {fav && <FavButton id={track.id} title={music.title} />}
      <PlayButton track={track} title={music.title} queue={queue} />
    </li>
  )
})
