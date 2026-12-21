import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { IconChevronLeft } from '../../components/icons'
import { getApi } from '../../data/api'
import type { Message } from '../../data/types'

const LIMIT = 3
/** بیش از این تعداد حرف = «طولانی»: کارت لینک می‌شود و «ادامهٔ متن» دارد (مثل کارت «نکتهٔ این ساعت») */
export const LONG_MESSAGE = 110
export const isLongMessage = (text: string) => text.trim().length > LONG_MESSAGE
const initialOf = (name: string) => Array.from(name.trim())[0] ?? '🕊️'

function useRecentMessages() {
  // کلید با پیشوند ['messages'] شروع می‌شود تا با ارسال پیام تازه ابطال شود
  return useQuery({
    queryKey: ['messages', 'recent', LIMIT],
    queryFn: () => getApi().listMessages({ limit: LIMIT }),
    staleTime: 60_000,
  })
}

function Row({ m }: { m: Message }) {
  const long = isLongMessage(m.message)
  const body = (
    <>
      <span className="rm__avatar" aria-hidden>{initialOf(m.name)}</span>
      <span className="rm__body">
        <strong className="rm__name">{m.name || 'ناشناس'}</strong>
        <span className={`rm__text${long ? ' rm__text--clamp' : ''}`}>{m.message}</span>
        {long && <span className="rm__more">ادامهٔ متن ‹</span>}
      </span>
    </>
  )
  return long
    ? <li><Link to={`/messages#m-${m.id}`} className="rm__row rm__row--link">{body}</Link></li>
    : <li className="rm__row">{body}</li>
}

/** کارت صفحهٔ اول: سه «درد و دل» آخر + دکمهٔ «همه». بدون پیام یا با خطا نمایش داده نمی‌شود. */
export function RecentMessages() {
  const q = useRecentMessages()
  const items = q.data?.items.slice(0, LIMIT) ?? []
  if (q.isPending) return <div className="rm rm--skel" aria-hidden />
  if (items.length === 0) return null
  return (
    <section className="rm" aria-label="آخرین درد و دل‌ها">
      <header className="rm__head">
        <h3>آخرین درد و دل‌ها</h3>
        <Link to="/messages" className="rm__all">همه <IconChevronLeft size={16} aria-hidden /></Link>
      </header>
      <ul className="rm__list">{items.map((m) => <Row key={m.id} m={m} />)}</ul>
    </section>
  )
}
