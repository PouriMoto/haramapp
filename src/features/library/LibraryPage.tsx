import { ListState } from '../../components/ListState'
import { IconExternalLink } from '../../components/icons'
import { resolveMedia, useManifest } from '../../content/hooks'
import { useLibraryBooks } from '../../content/library'
import { BookCard } from './BookCard'

/** کتابخانه: چهار کارت عمودی ۲×۲ — مفاتیح، صحیفه، نهج‌البلاغه و قرآن نئون (با رنگ و تصویر خودشان). */
export function LibraryPage() {
  const q = useLibraryBooks()
  const m = useManifest()
  const quran = m.data?.links.find((l) => l.icon === 'quran')
  return (
    <section>
      <h2 className="page-title">کتابخانه</h2>
      <ListState loading={q.isPending} error={q.isError} empty={q.data?.length === 0} emptyText="کتابخانه هنوز خالی است." onRetry={() => void q.refetch()}>
        <div className="book-grid book-grid--four">
          {q.data?.map((b) => <BookCard key={b.id} book={b} />)}
          {quran && (
            <a href={quran.url} target="_blank" rel="noopener noreferrer" className="book-card book-card--quran">
              {quran.image && <img src={resolveMedia(quran.image)} alt="" loading="lazy" width={320} height={427} />}
              <span className="book-card__t">
                <strong>{quran.title}</strong>
                <small>{quran.subtitle ?? 'خواندن قرآن'} <IconExternalLink size={12} aria-hidden /></small>
              </span>
            </a>
          )}
        </div>
      </ListState>
    </section>
  )
}
