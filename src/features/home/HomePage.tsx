import { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { LayoutCtx } from '../../app/AppLayout'
import { Banner } from '../../components/Banner'
import { HScroller } from '../../components/HScroller'
import { IconChevronLeft, IconSearch } from '../../components/icons'
import { ListState } from '../../components/ListState'
import { OccasionCard } from '../../components/OccasionCard'
import { SectionHeader } from '../../components/SectionHeader'
import { useBanners, useHomeContent } from '../../content/hooks'
import { getLastRead, useLibraryBooks } from '../../content/library'
import { pickBanner } from '../../content/selectors'
import { musicTrack } from '../../content/tracks'
import { BookCard } from '../library/BookCard'
import { MusicCard } from '../music/MusicCard'
import { PrayerCard } from '../prayers/PrayerCard'
import { ToolCards } from '../tools/ToolCards'
import { VideoCard } from '../videos/VideoCard'
import { FeelCard } from './FeelCard'
import { RecentMessages } from './RecentMessages'
import { HeroVideo } from './HeroVideo'
import { VideoRail } from './VideoRail'
import { WisdomCard } from './WisdomCard'

/**
 * ترتیب صفحهٔ اصلی (نشست ۱۲): جستجو ← مناسبت ← کتابخانه ← قرآن نئون ← نکتهٔ ساعت ← ویدیوی معرفی
 * ← دعاها (افقی) ← بنر ← نوا (افقی) ← ویدیوها (افقی) ← آخرین درد و دل‌ها + درد و دل + استخاره/فال/پخش زنده.
 */
export function HomePage() {
  const { data, isPending, isError, refetch } = useHomeContent(null)
  const { openSearch, openMessage } = useOutletContext<LayoutCtx>()
  const books = useLibraryBooks()
  const last = getLastRead()

  const prayers = data?.prayers.shown ?? []
  const music = useMemo(() => (data?.music.shown ?? []).map((m) => ({ music: m, track: musicTrack(m) })), [data])
  const queue = useMemo(() => music.map((r) => r.track), [music])
  const retry = () => void refetch()
  const banners = useBanners('home')
  const [slot] = useState(() => Math.floor(Math.random() * 1000)) // هر بار باز شدن صفحه، چرخش متفاوت
  const banner = pickBanner(banners, slot)

  return (
    <>
      <button type="button" className="home-search" onClick={openSearch}>
        <IconSearch size={20} aria-hidden /> جستجو در مفاتیح، نهج‌البلاغه، صحیفه، نوا و ویدیو…
      </button>

      {data && <OccasionCard active={data.active} available={data.chips.map((c) => c.id)} />}

      <div className="book-grid">{books.data?.map((b) => <BookCard key={b.id} book={b} />)}</div>
      {last && <Link to={`/library/${last.book}/${last.id}`} className="continue-card">ادامهٔ مطالعه: <strong>{last.title}</strong><IconChevronLeft size={18} aria-hidden /></Link>}

      <ToolCards only={['quran']} large />
      <WisdomCard />

      {data?.featured ? (
        <section aria-label="ویدیوی معرفی"><ul className="rows"><VideoCard video={data.featured} /></ul></section>
      ) : <HeroVideo />}

      <SectionHeader title="زیارت‌نامه‌ها و دعاها" moreTo="/prayers" moreLabel={data ? `همه (${data.prayers.total.toLocaleString('fa-IR')})` : undefined} />
      <ListState loading={isPending} error={isError} empty={prayers.length === 0} emptyText="هنوز دعایی اضافه نشده است." onRetry={retry}>
        <HScroller label="دعاها و زیارت‌نامه‌ها" moreTo="/prayers">
          {prayers.map((p) => <PrayerCard key={p.id} prayer={p} />)}
        </HScroller>
      </ListState>

      {banner && <Banner banner={banner} />}

      <SectionHeader title="نوای معنوی" moreTo="/music" moreLabel={data ? `همه (${data.music.total.toLocaleString('fa-IR')})` : undefined} />
      <ListState loading={isPending} error={isError} empty={music.length === 0} emptyText="هنوز نوایی اضافه نشده است." onRetry={retry}>
        <HScroller label="نوای معنوی" moreTo="/music">
          {music.map((r) => <MusicCard key={r.music.id} music={r.music} track={r.track} queue={queue} />)}
        </HScroller>
      </ListState>

      {data && data.videos.shown.length > 0 && (
        <>
          <SectionHeader title="ویدیوها" moreTo="/videos" moreLabel={`همه (${data.videos.total.toLocaleString('fa-IR')})`} />
          <VideoRail videos={data.videos.shown} moreTo="/videos" />
        </>
      )}

      <section className="tools" aria-label="درد و دل و ابزارهای معنوی">
        <h3 className="lib-h">درد و دل، استخاره، فال و پخش زنده</h3>
        <RecentMessages />
        <FeelCard onOpen={openMessage} />
        <ToolCards skip={['quran']} />
      </section>
    </>
  )
}
