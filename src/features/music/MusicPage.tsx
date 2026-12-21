import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Banner } from '../../components/Banner'
import { CategoryChips } from '../../components/CategoryChips'
import { HScroller } from '../../components/HScroller'
import { IconChevronRight } from '../../components/icons'
import { ListState } from '../../components/ListState'
import { SearchBox } from '../../components/SearchBox'
import { SectionHeader } from '../../components/SectionHeader'
import { useCategoryParam } from '../../components/useCategoryParam'
import { buildArtists, musicOfArtist } from '../../content/artists'
import { resolveMedia, useBanners, useCategories, useMusic, useOccasions } from '../../content/hooks'
import { RAIL_LIMIT, categoryCounts, groupByCategory, inCategory, pickBanner } from '../../content/selectors'
import { musicTrack } from '../../content/tracks'
import { useInfiniteSentinel } from '../../components/useInfiniteSentinel'
import { useMadahi } from '../../content/madahi'
import { normalizeSearch } from '../../lib/text'
import { ArtistAvatar, ArtistRail } from './ArtistRail'
import { MusicCard } from './MusicCard'
import { MusicRow } from './MusicRow'

const PAGE = 40
const isArchive = (id: string) => id.startsWith('md')

/**
 * «مداحان و نوای معنوی» (نشست ۱۲) + آرشیو مداحی (music.db) در یک صفحه. بدون دسته ← «سایر». سه حالت:
 *  ۱) خانه: جستجو ← ردیف مداحان ← بنر ← ردیف افقی برای هر مناسبت/دسته (دسته = همان اتصال به مناسبت در استودیو)
 *  ۲) ?artist=<id>: نواهای یک مداح   ۳) ?cat=<id> یا جستجو: فهرست عمودی
 */
export function MusicPage() {
  const music = useMusic()
  const archive = useMadahi()
  const { isPending, isError, refetch } = music
  const [limit, setLimit] = useState(PAGE)
  const [q, setQ] = useState('')
  const [cat, setCat] = useCategoryParam()
  const [sp] = useSearchParams()
  const artistId = sp.get('artist')
  const categories = useCategories()
  const { boost } = useOccasions()
  const banners = useBanners('home')
  const [slot] = useState(() => Math.floor(Math.random() * 1000))
  const banner = pickBanner(banners, slot)

  const all = useMemo(() => [...(music.data ?? []), ...(archive.data ?? [])], [music.data, archive.data])
  const artists = useMemo(() => buildArtists(all, resolveMedia), [all])
  const chips = useMemo(() => categoryCounts(all, categories), [all, categories])
  const active = cat && chips.some((c) => c.id === cat) ? cat : null
  const artist = artistId ? artists.find((a) => a.id === artistId) : undefined
  const needle = normalizeSearch(q)
  const listMode = !!artist || !!active || needle !== ''

  const rows = useMemo(() => {
    const base = artist ? musicOfArtist(all, artist.id) : inCategory(all, active)
    return base
      .filter((m) => !needle || normalizeSearch(`${m.title} ${m.artist}`).includes(needle))
      .map((m) => ({ music: m, track: musicTrack(m) }))
  }, [all, artist, active, needle])
  const shown = useMemo(() => rows.slice(0, limit), [rows, limit])
  const queue = useMemo(() => shown.map((r) => r.track), [shown])
  const more = shown.length < rows.length
  const sentinel = useInfiniteSentinel(() => setLimit((n) => n + PAGE), more)
  const groups = useMemo(() => groupByCategory(all, categories, boost), [all, categories, boost])
  const matchedArtists = useMemo(() => (needle ? artists.filter((a) => normalizeSearch(a.name).includes(needle)) : []), [artists, needle])

  return (
    <section>
      {artist ? (
        <>
          <Link to="/music" className="back-link"><IconChevronRight size={18} aria-hidden /> همهٔ مداحان</Link>
          <div className="artist-head">
            <ArtistAvatar artist={artist} size={84} />
            <div><h2 className="page-title">{artist.name}</h2><p className="muted">{artist.count.toLocaleString('fa-IR')} نوا</p></div>
          </div>
        </>
      ) : (
        <h2 className="page-title">مداحان و نوای معنوی</h2>
      )}

      {!artist && <SearchBox value={q} onChange={(v) => { setQ(v); setLimit(PAGE) }} placeholder="جستجو در نواها یا نام مداح" />}

      {!listMode && !isPending && !isError && (
        <>
          <SectionHeader title="مداحان" />
          <ArtistRail artists={artists} />
          {banner && <Banner banner={banner} />}
        </>
      )}

      {!artist && listMode && <CategoryChips items={chips} value={active} onChange={setCat} total={all.length} />}
      {needle !== '' && matchedArtists.length > 0 && <><SectionHeader title="مداحان" /><ArtistRail artists={matchedArtists} /></>}

      {listMode ? (
        <ListState loading={isPending} error={isError} empty={rows.length === 0} emptyText={q ? 'موردی پیدا نشد.' : 'هنوز نوایی اضافه نشده است.'} onRetry={() => void refetch()}>
          <ul className="rows">{shown.map((r) => <MusicRow key={r.music.id} music={r.music} track={r.track} queue={queue} fav={!isArchive(r.music.id)} />)}</ul>
          {more && <div ref={sentinel} className="sentinel" aria-hidden>…</div>}
        </ListState>
      ) : (
        <ListState loading={isPending} error={isError} empty={all.length === 0} emptyText="هنوز نوایی اضافه نشده است." onRetry={() => void refetch()}>
          {groups.map((g) => {
            const shown = g.items.slice(0, RAIL_LIMIT).map((m) => ({ music: m, track: musicTrack(m) }))
            const q2 = shown.map((r) => r.track)
            return (
              <div key={g.id}>
                <SectionHeader title={g.title} moreTo={`/music?cat=${g.id}`} moreLabel={`همه (${g.items.length.toLocaleString('fa-IR')})`} />
                <HScroller label={g.title} moreTo={g.items.length > RAIL_LIMIT ? `/music?cat=${g.id}` : undefined}>
                  {shown.map((r) => <MusicCard key={r.music.id} music={r.music} track={r.track} queue={q2} fav={!isArchive(r.music.id)} />)}
                </HScroller>
              </div>
            )
          })}
          {archive.isPending && <p className="list-state list-state--msg">در حال بارگذاری آرشیو مداحی…</p>}
        </ListState>
      )}
    </section>
  )
}
