import { IconBook2 } from '../../components/icons'
import { memo } from 'react'
import { Link } from 'react-router-dom'
import { audioChoices } from '../../content/audio'
import { prayerTrack } from '../../content/tracks'
import type { Prayer } from '../../content/types'
import { DownloadButton } from '../player/DownloadButton'
import { FavButton } from '../favorites/FavButton'
import { useAudioPref } from '../player/audioPref'
import { usePlayer } from '../player/context'
import { PlayButton } from '../player/PlayButton'

export const PrayerRow = memo(function PrayerRow({ prayer }: { prayer: Prayer }) {
  const { current } = usePlayer()
  const pref = useAudioPref(prayer.id)
  const track = prayerTrack(prayer, pref) // صوتِ آخرین انتخاب کاربر برای این دعا
  const n = audioChoices(prayer).length
  const active = !!track && current?.id === track.id
  return (
    <li className={active ? 'row row--active' : 'row'}>
      <Link to={`/prayers/${prayer.id}`} className="row__main">
        <span className="row__cover row__cover--gold"><IconBook2 size={22} aria-hidden /></span>
        <span className="row__text">
          <strong>{prayer.title}</strong>
          {n > 1 && <span>🎧 {n.toLocaleString('fa-IR')} صوت</span>}
        </span>
      </Link>
      {track && <DownloadButton track={track} title={prayer.title} />}
      <FavButton id={`prayer:${prayer.id}`} title={prayer.title} />
      {track && <PlayButton track={track} title={prayer.title} />}
    </li>
  )
})
