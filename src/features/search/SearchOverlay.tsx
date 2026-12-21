import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconSearch, IconX } from '../../components/icons'
import { useManifest } from '../../content/hooks'
import { foldArabic, itemSubtitle, searchItems, useLibraryIndex, type LibItem } from '../../content/library'
import { musicTrack } from '../../content/tracks'
import { KindIcon } from '../library/KindIcon'
import { MusicRow } from '../music/MusicRow'
import { PrayerRow } from '../prayers/PrayerRow'
import { VideoCard } from '../videos/VideoCard'

const LIMIT = 5

function Group({ title, count, children }: { title: string; count: number; children: (n: number) => ReactNode }) {
  const [n, setN] = useState(LIMIT)
  if (count === 0) return null
  return (
    <section className="sr-group" aria-label={title}>
      <h3>{title} <small>{count.toLocaleString('fa-IR')}</small></h3>
      {children(n)}
      {n < count && <button type="button" className="btn btn--outline btn--block" onClick={() => setN(n + 20)}>نمایش بیشتر</button>}
    </section>
  )
}

function LibRows({ book, items, onPick, limit }: { book: string; items: LibItem[]; onPick(): void; limit: number }) {
  return (
    <ul className="rows">
      {items.slice(0, limit).map((it) => (
        <li key={it.id} className="row">
          <Link to={`/library/${book}/${it.id}`} className="row__main" onClick={onPick}>
            <KindIcon book={book} kind={it.kind} />
            <span className="row__text"><strong>{it.title}</strong>{itemSubtitle(book, it) && <span>{itemSubtitle(book, it)}</span>}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** جستجوی سراسری تمام‌صفحه: یک ورودی، نتایج دسته‌بندی‌شده، بستن با ✕ / Esc */
export function SearchOverlay({ open, onClose }: { open: boolean; onClose(): void }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  const manifest = useManifest()
  const mafatih = useLibraryIndex('mafatih', open)
  const sahifa = useLibraryIndex('sahifa', open)
  const nahj = useLibraryIndex('nahj', open)

  useEffect(() => {
    const d = dlg.current
    if (!d) return
    if (open && !d.open) { d.showModal(); input.current?.focus() }
    if (!open && d.open) d.close()
  }, [open])

  const term = foldArabic(q)
  const active = term.length >= 2
  const words = term.split(' ').filter(Boolean)
  const m = manifest.data
  const prayers = useMemo(() => (active && m ? m.prayers.filter((p) => words.every((w) => foldArabic(p.title).includes(w))) : []), [m, active, term]) // eslint-disable-line react-hooks/exhaustive-deps
  const music = useMemo(() => (active && m ? m.music.filter((x) => words.every((w) => foldArabic(`${x.title} ${x.artist}`).includes(w))) : []), [m, active, term]) // eslint-disable-line react-hooks/exhaustive-deps
  const videos = useMemo(() => (active && m ? m.videos.filter((x) => words.every((w) => foldArabic(x.title).includes(w))) : []), [m, active, term]) // eslint-disable-line react-hooks/exhaustive-deps
  const fMaf = useMemo(() => (active && mafatih.data ? searchItems(mafatih.data.items, q) : []), [mafatih.data, q, active])
  const fSah = useMemo(() => (active && sahifa.data ? searchItems(sahifa.data.items, q) : []), [sahifa.data, q, active])
  const fNahj = useMemo(() => (active && nahj.data ? searchItems(nahj.data.items, q) : []), [nahj.data, q, active])
  const queue = useMemo(() => music.map(musicTrack), [music])
  const loading = active && (mafatih.isPending || sahifa.isPending || nahj.isPending)
  const total = prayers.length + music.length + videos.length + fMaf.length + fSah.length + fNahj.length

  // مفاتیح به تفکیک باب
  const byChapter = useMemo(() => {
    const ch = mafatih.data?.chapters ?? []
    return ch.map((c) => ({ c, items: fMaf.filter((i) => i.chapter === c.id) })).filter((x) => x.items.length)
      .concat(fMaf.some((i) => !i.chapter) ? [{ c: { id: '', title: 'سایر' }, items: fMaf.filter((i) => !i.chapter) }] : [])
  }, [mafatih.data, fMaf])

  const close = () => { onClose() }

  return (
    <dialog ref={dlg} className="search-overlay" onClose={() => { setQ(''); onClose() }} aria-label="جستجوی سراسری">
      <div className="search-overlay__bar">
        <label className="search-box">
          <IconSearch size={18} aria-hidden />
          <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="دعا، زیارت، خطبه، نوا، ویدیو، مداح…" aria-label="جستجو" enterKeyHint="search" />
        </label>
        <button type="button" className="search-overlay__x" onClick={close} aria-label="بستن جستجو"><IconX size={24} aria-hidden /></button>
      </div>
      <div className="search-overlay__body">
        {!active && <p className="list-state list-state--msg">حداقل دو حرف بنویسید. در همهٔ بخش‌ها جستجو می‌شود؛ اعراب مهم نیست.</p>}
        {active && loading && <p className="list-state list-state--msg">در حال جستجو…</p>}
        {active && !loading && total === 0 && <p className="list-state list-state--msg">چیزی پیدا نشد. کلمهٔ کوتاه‌تری امتحان کنید.</p>}
        {active && (
          <>
            <Group title="دعاها و زیارت‌های برگزیده" count={prayers.length}>{(n) => <ul className="rows">{prayers.slice(0, n).map((p) => <PrayerRow key={p.id} prayer={p} />)}</ul>}</Group>
            <Group title="مفاتیح الجنان" count={fMaf.length}>
              {(n) => {
                let left = n
                return <>{byChapter.map(({ c, items }) => {
                  if (left <= 0) return null
                  const take = Math.min(left, items.length); left -= take
                  return <div key={c.id}><h4 className="sr-sub">{c.title}</h4><LibRows book="mafatih" items={items} limit={take} onPick={close} /></div>
                })}</>
              }}
            </Group>
            <Group title="نهج‌البلاغه" count={fNahj.length}>{(n) => <LibRows book="nahj" items={fNahj} limit={n} onPick={close} />}</Group>
            <Group title="صحیفهٔ سجادیه" count={fSah.length}>{(n) => <LibRows book="sahifa" items={fSah} limit={n} onPick={close} />}</Group>
            <Group title="نوای معنوی" count={music.length}>{(n) => <ul className="rows">{music.slice(0, n).map((x, i) => <MusicRow key={x.id} music={x} track={queue[i]} queue={queue} />)}</ul>}</Group>
            <Group title="ویدیو" count={videos.length}>{(n) => <ul className="rows">{videos.slice(0, n).map((v) => <VideoCard key={v.id} video={v} />)}</ul>}</Group>
          </>
        )}
      </div>
    </dialog>
  )
}
