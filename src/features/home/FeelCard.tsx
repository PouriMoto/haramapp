import { IconChevronLeft, IconPencil } from '../../components/icons'

/** «درد و دل با امام رضا (ع)»: کارت هم‌اندازهٔ کارت‌های ابزار، با رنگ مخصوص خودش (رز/میخکی) */
export function FeelCard({ onOpen }: { onOpen(): void }) {
  return (
    <button type="button" className="feel-card" onClick={onOpen}>
      <span className="feel-card__ic"><IconPencil size={28} aria-hidden /></span>
      <span className="feel-card__t">
        <strong>درد و دل با امام رضا (ع)</strong>
        <small>بنویسید؛ پس از تأیید مدیر در «درد و دل‌ها» منتشر می‌شود</small>
      </span>
      <IconChevronLeft size={20} aria-hidden />
    </button>
  )
}
