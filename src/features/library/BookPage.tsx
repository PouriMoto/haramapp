import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { IconChevronRight } from '../../components/icons'
import { KindIcon, chapterKind } from './KindIcon'
import { ListState } from '../../components/ListState'
import { SearchBox } from '../../components/SearchBox'
import { itemSubtitle, searchItems, useLibraryBooks, useLibraryIndex, type LibItem } from '../../content/library'
import { NotFoundPage } from '../../components/NotFoundPage'

const STEP = 60

function ItemList({ book, items }: { book: string; items: LibItem[] }) {
  const [n, setN] = useState(STEP)
  if (items.length === 0) return <p className="list-state list-state--msg">موردی پیدا نشد.</p>
  return (
    <>
      <ul className="rows">
        {items.slice(0, n).map((it) => {
          const sub = itemSubtitle(book, it)
          const na = it.audios?.length ?? 0
          return (
            <li key={it.id} className="row">
              <Link to={`/library/${book}/${it.id}`} className="row__main">
                <KindIcon book={book} kind={it.kind} />
                <span className="row__text">
                  <strong>{it.title}</strong>
                  {(sub || na > 0) && <span>{sub}{sub && na > 0 ? ' · ' : ''}{na > 0 && `🎧 ${na.toLocaleString('fa-IR')} صوت`}</span>}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      {n < items.length && <button type="button" className="btn btn--outline btn--block" onClick={() => setN(n + STEP)}>نمایش بیشتر ({(items.length - n).toLocaleString('fa-IR')} مورد دیگر)</button>}
    </>
  )
}

const NAHJ_TABS = [
  { id: 'sermon', label: 'خطبه‌ها', f: (i: LibItem) => i.kind === 'sermon' },
  { id: 'letter', label: 'نامه‌ها', f: (i: LibItem) => i.kind === 'letter' },
  { id: 'hekmat', label: 'حکمت‌ها', f: (i: LibItem) => i.kind === 'wisdom' && i.id.startsWith('hekmat') },
  { id: 'gharib', label: 'سخن مشکل', f: (i: LibItem) => i.kind === 'wisdom' && i.id.startsWith('gharib') },
]

export function BookPage() {
  const { book = '' } = useParams()
  const books = useLibraryBooks()
  const idx = useLibraryIndex(book)
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState('')
  const meta = books.data?.find((b) => b.id === book)
  const chapter = sp.get('c')
  const tab = sp.get('t') ?? 'sermon'
  const items = useMemo(() => idx.data?.items ?? [], [idx.data])
  const searching = q.trim().length > 0
  const found = useMemo(() => (searching ? searchItems(items, q) : []), [items, q, searching])

  if (books.data && !meta) return <NotFoundPage />

  const backTo = book === 'mafatih' && chapter ? '/library/mafatih' : '/library'
  const backLabel = book === 'mafatih' && chapter ? 'فهرست مفاتیح' : 'کتابخانه'

  let body: React.ReactNode = null
  if (searching) body = <ItemList book={book} items={found} />
  else if (book === 'mafatih' && idx.data) {
    const ch = idx.data.chapters.find((c) => c.id === chapter)
    if (ch) {
      body = <><h3 className="lib-h">{ch.title}</h3><ItemList book={book} items={items.filter((i) => i.chapter === ch.id)} /></>
    } else {
      body = (
        <>
          {idx.data.parts.map((p) => (
            <div key={p.id}>
              <h3 className="lib-h">{p.title}</h3>
              <div className="chapter-grid">
                {idx.data.chapters.filter((c) => c.part === p.id).map((c) => (
                  <button key={c.id} type="button" className="chapter-tile" onClick={() => setSp({ c: c.id })}>
                    <KindIcon book={book} kind={chapterKind(c.title)} />
                    <strong>{c.title}</strong>
                    <small>{(c.count ?? items.filter((i) => i.chapter === c.id).length).toLocaleString('fa-IR')} متن</small>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </>
      )
    }
  } else if (book === 'sahifa') {
    body = (
      <>
        <div className="num-grid" role="list">
          {items.map((it) => <Link key={it.id} role="listitem" to={`/library/sahifa/${it.id}`} className="num-tile" aria-label={it.title}>{(it.number ?? 0).toLocaleString('fa-IR')}</Link>)}
        </div>
        <h3 className="lib-h">فهرست دعاها</h3>
        <ItemList book={book} items={items} />
      </>
    )
  } else if (book === 'nahj') {
    const t = NAHJ_TABS.find((x) => x.id === tab) ?? NAHJ_TABS[0]
    body = (
      <>
        <div className="tabs" role="tablist">
          {NAHJ_TABS.map((x) => <button key={x.id} role="tab" type="button" aria-selected={x.id === t.id} className={x.id === t.id ? 'tab tab--on' : 'tab'} onClick={() => setSp({ t: x.id })}>{x.label}</button>)}
        </div>
        <ItemList key={t.id} book={book} items={items.filter(t.f)} />
      </>
    )
  } else if (idx.data) body = <ItemList book={book} items={items} />

  return (
    <section>
      <Link to={backTo} className="back-link"><IconChevronRight size={18} aria-hidden /> {backLabel}</Link>
      <h2 className="page-title">{meta?.title ?? 'کتابخانه'}</h2>
      <SearchBox value={q} onChange={setQ} placeholder={`جستجو در ${meta?.title ?? 'کتاب'}…`} />
      <ListState loading={idx.isPending} error={idx.isError} empty={false} emptyText="" onRetry={() => void idx.refetch()}>{body}</ListState>
    </section>
  )
}
