import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { IconChevronLeft, IconChevronRight, IconMinus, IconPlayerPauseFilled, IconPlayerPlayFilled, IconPlus, IconShare3 } from '../../components/icons'
import { ListState } from '../../components/ListState'
import { NotFoundPage } from '../../components/NotFoundPage'
import { audioChoices, pickAudio } from '../../content/audio'
import { libraryAsPrayer, setLastRead, useLibraryBooks, useLibraryIndex, useLibraryText } from '../../content/library'
import { prayerAudioTrack } from '../../content/tracks'
import { shareLink } from '../../lib/share'
import { useAudioPref } from '../player/audioPref'
import { usePlayer } from '../player/context'
import { AudioPicker } from '../prayers/AudioPicker'
import { MarkdownView } from '../prayers/MarkdownView'
import { useFontScale } from '../prayers/useFontScale'

export function ReaderPage() {
  const { book = '', id = '' } = useParams()
  const books = useLibraryBooks()
  const idx = useLibraryIndex(book)
  const text = useLibraryText(book, id)
  const { scale, bigger, smaller, canBigger, canSmaller } = useFontScale()
  const { current, playing, play } = usePlayer()
  const [picking, setPicking] = useState(false)
  const pos = idx.data ? idx.data.items.findIndex((i) => i.id === id) : -1
  const item = pos >= 0 ? idx.data?.items[pos] : undefined
  const prev = pos > 0 ? idx.data?.items[pos - 1] : undefined
  const next = pos >= 0 ? idx.data?.items[pos + 1] : undefined
  const prayer = useMemo(() => (item ? libraryAsPrayer(item) : undefined), [item])
  const pref = useAudioPref(prayer?.id ?? '')
  const choices = prayer ? audioChoices(prayer) : []
  const chosen = prayer ? pickAudio(prayer, pref) : undefined
  const track = prayer && chosen ? prayerAudioTrack(prayer, chosen) : undefined
  const active = !!track && current?.id === track.id
  const bookTitle = books.data?.find((b) => b.id === book)?.title ?? 'کتابخانه'

  useEffect(() => { if (item) setLastRead({ book, id: item.id, title: item.title }) }, [book, item])
  useEffect(() => { window.scrollTo(0, 0) }, [id])

  const back = <Link to={`/library/${book}${item?.chapter && book === 'mafatih' ? `?c=${item.chapter}` : ''}`} className="back-link"><IconChevronRight size={18} aria-hidden /> {bookTitle}</Link>
  if (idx.isPending || idx.isError) return <section>{back}<ListState loading={idx.isPending} error={idx.isError} empty={false} emptyText="" onRetry={() => void idx.refetch()}>{null}</ListState></section>
  if (!item || !prayer) return <NotFoundPage />

  return (
    <section>
      {back}
      <h2 className="page-title">{item.title}</h2>
      <div className="reader-tools">
        {track && (
          <button type="button" className="btn btn--icon" onClick={() => play(track)}>
            {active && playing ? <IconPlayerPauseFilled size={18} aria-hidden /> : <IconPlayerPlayFilled size={18} aria-hidden />}
            {active && playing ? 'توقف صوت' : 'پخش صوت'}
          </button>
        )}
        {choices.length > 1 && <button type="button" className="btn btn--outline audio-pick" onClick={() => setPicking(true)}>🎧 {prayer.audioMode === 'parts' ? 'بخش‌ها' : 'قاری'} ({choices.length.toLocaleString('fa-IR')})</button>}
        <button type="button" className="row__fav" onClick={() => void shareLink(item.title, `/library/${book}/${item.id}`)} aria-label="اشتراک‌گذاری"><IconShare3 size={20} aria-hidden /></button>
        <div className="font-ctl" role="group" aria-label="اندازه متن">
          <button type="button" onClick={smaller} disabled={!canSmaller} aria-label="کوچک‌تر کردن متن"><IconMinus size={18} aria-hidden /></button>
          <span aria-hidden>Aa</span>
          <button type="button" onClick={bigger} disabled={!canBigger} aria-label="بزرگ‌تر کردن متن"><IconPlus size={18} aria-hidden /></button>
        </div>
      </div>
      {choices.length > 1 && <AudioPicker prayer={prayer} open={picking} onClose={() => setPicking(false)} />}
      <ListState loading={text.isPending} error={text.isError} empty={text.data?.trim() === ''} emptyText="متنی ثبت نشده است." onRetry={() => void text.refetch()}>
        <article className="reader" style={{ '--scale': scale } as CSSProperties}><MarkdownView text={text.data ?? ''} /></article>
      </ListState>
      <nav className="reader-nav" aria-label="قبلی و بعدی">
        {prev ? <Link to={`/library/${book}/${prev.id}`} className="btn btn--outline"><IconChevronRight size={16} aria-hidden /> قبلی</Link> : <span />}
        {next ? <Link to={`/library/${book}/${next.id}`} className="btn btn--outline">بعدی <IconChevronLeft size={16} aria-hidden /></Link> : <span />}
      </nav>
    </section>
  )
}
