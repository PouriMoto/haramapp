import { useMemo, useState } from 'react'
import { CategoryChips } from '../../components/CategoryChips'
import { HScroller } from '../../components/HScroller'
import { ListState } from '../../components/ListState'
import { SearchBox } from '../../components/SearchBox'
import { SectionHeader } from '../../components/SectionHeader'
import { useCategoryParam } from '../../components/useCategoryParam'
import { useCategories, useOccasions, useVideos } from '../../content/hooks'
import { RAIL_LIMIT, categoryCounts, groupByCategory, inCategory } from '../../content/selectors'
import { normalizeSearch } from '../../lib/text'
import { VideoCard } from './VideoCard'
import { VideoTile } from './VideoTile'
import { useVideoDialog } from './useVideoDialog'

/** ویدیوها: خانه = ردیف افقی برای هر مناسبت/دسته؛ با دسته یا جستجو = فهرست عمودی (هر کارت درجا پخش می‌شود). */
export function VideosPage() {
  const { data, isPending, isError, refetch } = useVideos()
  const [q, setQ] = useState('')
  const [cat, setCat] = useCategoryParam()
  const categories = useCategories()
  const { boost } = useOccasions()
  const vp = useVideoDialog()
  const all = useMemo(() => data ?? [], [data])
  const chips = useMemo(() => categoryCounts(all, categories), [all, categories])
  const active = cat && chips.some((c) => c.id === cat) ? cat : null
  const needle = normalizeSearch(q)
  const listMode = !!active || needle !== ''
  const rows = useMemo(() => inCategory(all, active).filter((v) => !needle || normalizeSearch(v.title).includes(needle)), [all, active, needle])
  const groups = useMemo(() => groupByCategory(all, categories, boost), [all, categories, boost])

  return (
    <section>
      <h2 className="page-title">ویدیوها</h2>
      <SearchBox value={q} onChange={setQ} placeholder="جستجو در ویدیوها" />
      {listMode && <CategoryChips items={chips} value={active} onChange={setCat} total={all.length} />}
      {listMode ? (
        <ListState loading={isPending} error={isError} empty={rows.length === 0} emptyText={q ? 'موردی پیدا نشد.' : 'هنوز ویدیویی اضافه نشده است.'} onRetry={() => void refetch()}>
          <ul className="rows">{rows.map((v) => <VideoCard key={v.id} video={v} />)}</ul>
        </ListState>
      ) : (
        <ListState loading={isPending} error={isError} empty={all.length === 0} emptyText="هنوز ویدیویی اضافه نشده است." onRetry={() => void refetch()}>
          {groups.map((g) => (
            <div key={g.id}>
              <SectionHeader title={g.title} moreTo={`/videos?cat=${g.id}`} moreLabel={`همه (${g.items.length.toLocaleString('fa-IR')})`} />
              <HScroller label={g.title} moreTo={g.items.length > RAIL_LIMIT ? `/videos?cat=${g.id}` : undefined}>
                {g.items.slice(0, RAIL_LIMIT).map((v) => <VideoTile key={v.id} video={v} onPlay={vp.open} />)}
              </HScroller>
            </div>
          ))}
        </ListState>
      )}
      {vp.dialog}
    </section>
  )
}
