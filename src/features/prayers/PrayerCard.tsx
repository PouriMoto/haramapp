import { memo } from 'react'
import { Link } from 'react-router-dom'
import { HItem } from '../../components/HScroller'
import { IconBook2 } from '../../components/icons'
import { audioChoices } from '../../content/audio'
import { prayerTrack } from '../../content/tracks'
import type { Prayer } from '../../content/types'
import { FavButton } from '../favorites/FavButton'
import { useAudioPref } from '../player/audioPref'
import { usePlayer } from '../player/context'
import { DownloadButton } from '../player/DownloadButton'
import { PlayButton } from '../player/PlayButton'

/** کارت کوچک دعا/زیارت برای ردیف افقی: لمس کارت = باز شدن صفحهٔ دعا (همیشه)؛ پخش فقط با دکمهٔ ▶ زیر کارت. */
export const PrayerCard = memo(function PrayerCard({ prayer }: { prayer: Prayer }) {
  const { current } = usePlayer()
  const pref = useAudioPref(prayer.id)
  const track = prayerTrack(prayer, pref)
  const n = audioChoices(prayer).length
  const active = !!track && current?.id === track.id
  return (
    <HItem className={active ? 'hcard hcard--on' : 'hcard'}>
      <Link to={`/prayers/${prayer.id}`} className="hcard__main" aria-label={`باز کردن ${prayer.title}`}>
        <span className="hcard__img hcard__img--gold"><span className="hcard__ph hcard__ph--gold"><IconBook2 size={34} aria-hidden /></span></span>
        <strong className="hcard__t">{prayer.title}</strong>
        <span className="hcard__s">{n > 1 ? `🎧 ${n.toLocaleString('fa-IR')} صوت` : track ? 'صوت دارد' : 'فقط متن'}</span>
      </Link>
      <div className="hcard__tools">
        <FavButton id={`prayer:${prayer.id}`} title={prayer.title} />
        {track && <DownloadButton track={track} title={prayer.title} />}
        {track && <PlayButton track={track} title={prayer.title} />}
      </div>
    </HItem>
  )
})
