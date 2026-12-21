import { IconChevronRight, IconMinus, IconPlayerPauseFilled, IconPlayerPlayFilled, IconPlus, IconShare3 } from '../../components/icons'
import { useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ListState } from '../../components/ListState'
import { useManifest, usePrayerText } from '../../content/hooks'
import { audioChoices, pickAudio } from '../../content/audio'
import { prayerAudioTrack } from '../../content/tracks'
import { shareLink } from '../../lib/share'
import { FavButton } from '../favorites/FavButton'
import { useAudioPref } from '../player/audioPref'
import { usePlayer } from '../player/context'
import { DownloadButton } from '../player/DownloadButton'
import { AudioPicker } from './AudioPicker'
import { MarkdownView } from './MarkdownView'
import { useFontScale } from './useFontScale'

export function PrayerPage() {
  const { id } = useParams()
  const manifest = useManifest()
  const prayer = manifest.data?.prayers.find((p) => p.id === id)
  const text = usePrayerText(prayer?.text)
  const pref = useAudioPref(id ?? '')
  const [picking, setPicking] = useState(false)
  const choices = prayer ? audioChoices(prayer) : []
  const chosen = prayer ? pickAudio(prayer, pref) : undefined
  const track = prayer && chosen ? prayerAudioTrack(prayer, chosen) : undefined
  const { current, playing, play } = usePlayer()
  const { scale, bigger, smaller, canBigger, canSmaller } = useFontScale()
  const active = !!track && current?.id === track.id

  const back = (
    <Link to="/prayers" className="back-link"><IconChevronRight size={18} aria-hidden /> همه دعاها</Link>
  )

  if (manifest.isPending || manifest.isError) {
    return (
      <section>
        {back}
        <ListState loading={manifest.isPending} error={manifest.isError} empty={false} emptyText="" onRetry={() => void manifest.refetch()}>{null}</ListState>
      </section>
    )
  }
  if (!prayer) {
    return (
      <section>
        {back}
        <p className="list-state list-state--msg">این دعا پیدا نشد.</p>
      </section>
    )
  }

  return (
    <section>
      {back}
      <h2 className="page-title">{prayer.title}</h2>

      {track && (
        <div className="dock">
          <div className="dock__btns">
            <button type="button" className="dock__play" onClick={() => play(track)}>
              {active && playing ? <IconPlayerPauseFilled size={26} aria-hidden /> : <IconPlayerPlayFilled size={26} aria-hidden />}
              <span><strong>{active && playing ? 'توقف صوت' : 'پخش صوت'}</strong>{chosen && <small>{chosen.reciter ?? chosen.label}</small>}</span>
            </button>
            {choices.length > 1 && (
              <button type="button" className="dock__reciter" onClick={() => setPicking(true)} aria-label={`${prayer.audioMode === 'parts' ? 'انتخاب بخش' : 'انتخاب قاری'}؛ ${choices.length.toLocaleString('fa-IR')} مورد`}>
                <span aria-hidden>🎧</span>
                <span><strong>{prayer.audioMode === 'parts' ? 'بخش‌ها' : 'قاری'}</strong><small>{choices.length.toLocaleString('fa-IR')} مورد</small></span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="reader-tools">
        <FavButton id={`prayer:${prayer.id}`} title={prayer.title} />
        {track && <DownloadButton track={track} title={prayer.title} className="row__fav" />}
        <button type="button" className="row__fav" onClick={() => void shareLink(prayer.title, `/prayers/${prayer.id}`)} aria-label="اشتراک‌گذاری"><IconShare3 size={20} aria-hidden /></button>
        <div className="font-ctl" role="group" aria-label="اندازه متن">
          <button type="button" onClick={smaller} disabled={!canSmaller} aria-label="کوچک‌تر کردن متن"><IconMinus size={18} aria-hidden /></button>
          <span aria-hidden>Aa</span>
          <button type="button" onClick={bigger} disabled={!canBigger} aria-label="بزرگ‌تر کردن متن"><IconPlus size={18} aria-hidden /></button>
        </div>
      </div>

      {choices.length > 1 && chosen && (
        <p className="audio-now">{prayer.audioMode === 'parts' ? 'بخش' : 'قاری'} انتخاب‌شده: <strong>{chosen.reciter ?? chosen.label}</strong></p>
      )}
      {choices.length > 1 && <AudioPicker prayer={prayer} open={picking} onClose={() => setPicking(false)} />}

      <ListState loading={text.isPending} error={text.isError} empty={text.data?.trim() === ''} emptyText="متنی برای این دعا ثبت نشده است." onRetry={() => void text.refetch()}>
        <article className="reader" style={{ '--scale': scale } as CSSProperties}>
          <MarkdownView text={text.data ?? ''} />
        </article>
      </ListState>
    </section>
  )
}
