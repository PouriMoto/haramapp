import { IconBook2, IconHeartHandshake, IconMessageCircle, IconMicrophone, IconMoon, IconQuote } from '../../components/icons'

const KIND_ICON = { dua: IconHeartHandshake, ziyarat: IconMoon, sermon: IconMicrophone, letter: IconMessageCircle, wisdom: IconQuote } as const
const BOOK_HUE: Record<string, string> = { mafatih: '#0f766e', nahj: '#b45309', sahifa: '#6d28d9' }

export function KindIcon({ book, kind }: { book: string; kind?: string }) {
  const I = (kind && KIND_ICON[kind as keyof typeof KIND_ICON]) || IconBook2
  const c = BOOK_HUE[book] ?? 'var(--primary)'
  return <span className="row__kind" style={{ color: c, background: `color-mix(in srgb, ${c} 14%, transparent)` }}><I size={22} /></span>
}

/** نوع نمایشی یک «باب» مفاتیح از روی عنوان (برای آیکن فهرست اولیه) */
export function chapterKind(title: string): string | undefined {
  if (/زیار/.test(title)) return 'ziyarat'
  if (/ادعیه|دعا|ذکر|عوذ/.test(title)) return 'dua'
  if (/اعمال|نماز|آداب/.test(title)) return 'letter'
  if (/خواص|سوره/.test(title)) return 'wisdom'
  return undefined
}
