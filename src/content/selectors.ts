export interface Sortable { id: string; order: number; pinned: boolean; addedAt: string; categories: string[] }

/**
 * pinned → (اگر boost داده شود) آیتم‌های دستهٔ مناسبت فعال → order → جدیدترین → id.
 * boost = دسته‌های مناسبت‌های فعال؛ خالی/ندادن = ترتیب عادی.
 */
export function sortContent<T extends Sortable>(items: readonly T[], boost: readonly string[] = []): T[] {
  const hot = (i: T) => (boost.length > 0 && i.categories.some((c) => boost.includes(c)) ? 1 : 0)
  return [...items].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || hot(b) - hot(a) || a.order - b.order || b.addedAt.localeCompare(a.addedAt) || a.id.localeCompare(b.id),
  )
}

/** صفحه اصلی: حداکثر `limit` مورد؛ بقیه در صفحهٔ «همه» */
export function homeSlice<T extends Sortable>(items: readonly T[], limit: number, boost: readonly string[] = []) {
  const sorted = sortContent(items, boost)
  return { shown: sorted.slice(0, limit), total: sorted.length, hasMore: sorted.length > limit }
}

/** فیلتر دسته؛ آیتم بدون دسته در «other» حساب می‌شود. cat خالی = همه */
export function inCategory<T extends Sortable>(items: readonly T[], cat: string | null | undefined): T[] {
  if (!cat) return [...items]
  return items.filter((i) => i.categories.includes(cat) || (cat === 'other' && i.categories.length === 0))
}

/** دسته‌هایی که حداقل یک آیتم دارند، با تعداد؛ به ترتیب دسته‌ها */
export function categoryCounts<T extends Sortable>(items: readonly T[], categories: readonly { id: string; title: string }[]) {
  return categories
    .map((c) => ({ ...c, count: inCategory(items, c.id).length }))
    .filter((c) => c.count > 0)
}

export interface BannerLike {
  id: string
  placement: 'home' | 'messages' | 'both'
  startsAt?: string
  endsAt?: string
  weight: number
}

/** بنرهای فعال برای یک جایگاه در لحظهٔ `now` (بازهٔ تاریخ شامل ابتدا و انتها) */
export function activeBanners<T extends BannerLike>(banners: readonly T[], placement: 'home' | 'messages', now: number): T[] {
  return banners
    .filter((b) => b.placement === 'both' || b.placement === placement)
    .filter((b) => (!b.startsAt || Date.parse(b.startsAt) <= now) && (!b.endsAt || now <= Date.parse(b.endsAt)))
    .sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id))
}

/** انتخاب چرخشی: slot مثلاً شمارهٔ جایگاه در لیست؛ همان ورودی = همان خروجی (قابل پیش‌بینی/تست) */
export function pickBanner<T>(list: readonly T[], slot: number): T | null {
  return list.length === 0 ? null : list[((slot % list.length) + list.length) % list.length]
}

export interface CategoryGroup<T> { id: string; title: string; items: T[] }

/**
 * گروه‌بندی برای ردیف‌های افقی: هر دستهٔ دارای آیتم یک گروه.
 * ترتیب: دسته‌های مناسبتِ فعال (boost) ← ترتیب دسته‌ها در content.json ← «سایر» آخر.
 * آیتمِ چنددسته‌ای در هر دستهٔ خودش می‌آید؛ آیتم بی‌دسته در «سایر».
 */
export function groupByCategory<T extends Sortable>(
  items: readonly T[],
  categories: readonly { id: string; title: string; order: number }[],
  boost: readonly string[] = [],
): CategoryGroup<T>[] {
  const known = new Set(categories.map((c) => c.id))
  const groups = categories
    .filter((c) => c.id !== 'other')
    .map((c) => ({ id: c.id, title: c.title, order: c.order, items: items.filter((i) => i.categories.includes(c.id)) }))
    .filter((g) => g.items.length > 0)
    .sort((a, b) => Number(boost.includes(b.id)) - Number(boost.includes(a.id)) || a.order - b.order || a.id.localeCompare(b.id))
  const rest = items.filter((i) => i.categories.length === 0 || !i.categories.some((c) => known.has(c)) || i.categories.includes('other'))
  const other = categories.find((c) => c.id === 'other')
  return [
    ...groups.map(({ id, title, items: it }) => ({ id, title, items: it })),
    ...(rest.length > 0 ? [{ id: 'other', title: other?.title ?? 'سایر', items: rest }] : []),
  ]
}

/** حداکثر تعداد کارت در ردیف‌های افقی صفحهٔ اصلی و ردیف‌های دسته */
export const RAIL_LIMIT = 12
