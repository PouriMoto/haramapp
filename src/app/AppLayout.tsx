import { IconBook2, IconBooks, IconBroadcast, IconDots, IconHeart, IconHeartFilled, IconHeartHandshake, IconHome, IconMessageCircle, IconMoon, IconMusic, IconPencil, IconSearch, IconSettings, IconSparkles, IconSun, IconVideoOff } from '../components/icons'
import { Sheet } from '../components/Sheet'
import { UpdatePopup } from '../components/UpdatePopup'
import { WaitCard, useDelayed } from '../components/WaitCard'
import { ShareFallback } from '../components/ShareFallback'
import { SearchOverlay } from '../features/search/SearchOverlay'
import { useEffect, useMemo, useState } from 'react'
import { InstallPrompt } from '../components/InstallPrompt'
import { OfflineNotice } from '../components/OfflineNotice'
import { Toaster } from '../components/Toaster'
import { toggleTheme } from '../lib/theme'
import { Link, NavLink, Outlet, useLocation, useNavigation } from 'react-router-dom'
import { MessageSheet } from '../features/messages/MessageSheet'
import { MiniPlayer } from '../features/player/MiniPlayer'
import { usePlayer } from '../features/player/context'

export interface LayoutCtx { openSearch(): void; openMessage(): void }

export function AppLayout() {
  const { current } = usePlayer()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const { pathname } = useLocation()
  const navigating = useNavigation().state === 'loading'
  const showWait = useDelayed(navigating, 700)
  useEffect(() => { setSearchOpen(false) }, [pathname])
  const ctx = useMemo<LayoutCtx>(() => ({ openSearch: () => setSearchOpen(true), openMessage: () => setSheetOpen(true) }), [])
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  return (
    <>
      <header className="app-header">
        <h1>امام رضا (ع) قربونت برم</h1>
        <p>درد و دل‌های خود را با آقا در میان بگذارید</p>
        <div className="app-header__tools">
          <Link to="/favorites" aria-label="علاقه‌مندی‌ها"><IconHeart size={20} aria-hidden /></Link>
          <button type="button" onClick={() => setDark(toggleTheme() === 'dark')} aria-label="تغییر حالت شب و روز">{dark ? <IconSun size={20} aria-hidden /> : <IconMoon size={20} aria-hidden />}</button>
        </div>
      </header>

      <main className={current ? 'app-main has-player' : 'app-main'}>
        <OfflineNotice />
        <Outlet context={ctx} />
      </main>

      <MiniPlayer />
      <Toaster />

      <nav className="bottom-nav" aria-label="ناوبری اصلی">
        <NavLink to="/" end className="nav-item"><IconHome size={22} aria-hidden /><span>خانه</span></NavLink>
        <NavLink to="/library" className="nav-item"><IconBooks size={22} aria-hidden /><span>کتابخانه</span></NavLink>
        <button type="button" className="nav-item" onClick={() => setSearchOpen(true)}><IconSearch size={22} aria-hidden /><span>جستجو</span></button>
        <NavLink to="/help" className="nav-item"><IconHeartHandshake size={22} aria-hidden /><span>همیاری</span></NavLink>
        <button type="button" className="nav-item" onClick={() => setMoreOpen(true)}><IconDots size={22} aria-hidden /><span>بیشتر</span></button>
      </nav>

      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="بیشتر">
        <ul className="more-list" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setMoreOpen(false) }}>
          <li><button type="button" className="more-item more-item--hl" onClick={() => { setMoreOpen(false); setSheetOpen(true) }}><IconPencil size={20} aria-hidden /> درد و دل با امام رضا (ع)</button></li>
          <li><Link to="/messages" className="more-item"><IconMessageCircle size={20} aria-hidden /> درد و دل‌های دیگران</Link></li>
          <li><Link to="/stats" className="more-item"><IconHeart size={20} aria-hidden /> صلوات‌شمار</Link></li>
          <li><Link to="/zikr" className="more-item"><IconSparkles size={20} aria-hidden /> ذکرشمار</Link></li>
          <li><Link to="/prayers" className="more-item"><IconBook2 size={20} aria-hidden /> دعاها و زیارت‌های برگزیده</Link></li>
          <li><Link to="/music" className="more-item"><IconMusic size={20} aria-hidden /> مداحان و نوای معنوی</Link></li>
          <li><Link to="/videos" className="more-item"><IconVideoOff size={20} aria-hidden /> ویدیوها</Link></li>
          <li><Link to="/live" className="more-item"><IconBroadcast size={20} aria-hidden /> پخش زندهٔ حرم</Link></li>
          <li><Link to="/site/estekhareh" className="more-item"><IconBook2 size={20} aria-hidden /> استخاره به قرآن کریم</Link></li>
          <li><Link to="/site/hafez" className="more-item"><IconSparkles size={20} aria-hidden /> فال حافظ</Link></li>
          <li><Link to="/favorites" className="more-item"><IconHeartFilled size={20} aria-hidden /> علاقه‌مندی‌ها</Link></li>
          <li><Link to="/settings" className="more-item"><IconSettings size={20} aria-hidden /> تنظیمات</Link></li>
        </ul>
      </Sheet>
      <UpdatePopup />
      <InstallPrompt />
      {showWait && <WaitCard overlay />}
      <ShareFallback />
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      <MessageSheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </>
  )
}
