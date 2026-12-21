import { Link } from 'react-router-dom'
import { IconQuote } from '../../components/icons'
import { KIND_LABEL, itemSubtitle, useHourlyWisdom } from '../../content/library'

const BOOK_NAME: Record<string, string> = { nahj: 'نهج‌البلاغه', sahifa: 'صحیفهٔ سجادیه' }

/** «نکتهٔ این ساعت»: هر ساعت یک متن از نهج‌البلاغه یا صحیفهٔ سجادیه (فقط این دو کتاب)؛ باکس چشم‌گیر با رنگ جدا از «درد و دل». */
export function WisdomCard() {
  const { book, item, text, loading, error } = useHourlyWisdom()
  if (error) return null
  if (loading || !item) return <div className="wisdom wisdom--skel" aria-hidden />
  return (
    <Link to={`/library/${book}/${item.id}`} className={`wisdom wisdom--${book}`}>
      <IconQuote size={54} className="wisdom__q" aria-hidden />
      <span className="wisdom__chip">✦ نکتهٔ این ساعت</span>
      {text && <p className="wisdom__text">{text}</p>}
      <span className="wisdom__src">
        <strong>{BOOK_NAME[book]}</strong>
        <span>{item.title}{itemSubtitle(book, item) || KIND_LABEL[item.kind] ? ` · ${itemSubtitle(book, item) ?? KIND_LABEL[item.kind]}` : ''}</span>
      </span>
      <span className="wisdom__more">ادامهٔ متن ‹</span>
    </Link>
  )
}
