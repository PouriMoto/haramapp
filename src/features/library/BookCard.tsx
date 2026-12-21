import { Link } from 'react-router-dom'
import { resolveMedia } from '../../content/hooks'
import type { LibBook } from '../../content/library'

/** کارت کاور کتاب (صفحهٔ اصلی و کتابخانه) */
export function BookCard({ book }: { book: LibBook }) {
  return (
    <Link to={`/library/${book.id}`} className={`book-card book-card--${book.id}`}>
      {book.cover && <img src={resolveMedia(book.cover)} alt="" loading="lazy" width={160} height={160} />}
      <span className="book-card__t">
        <strong>{book.title}</strong>
        <small>{book.count.toLocaleString('fa-IR')} متن</small>
      </span>
    </Link>
  )
}
