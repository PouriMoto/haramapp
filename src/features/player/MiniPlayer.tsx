import { usePlayer } from './context'
import { useDocked } from './dock'
import { PlayerPanel } from './PlayerPanel'

/** پخش‌کنندهٔ ثابت پایین. وقتی نوار چسبانِ صفحهٔ دعا فعال است پنهان می‌شود تا دو پلیر هم‌زمان دیده نشود. */
export function MiniPlayer() {
  const { current } = usePlayer()
  const docked = useDocked()
  if (!current || docked) return null
  return (
    <section className="mini-player" aria-label="پخش‌کننده">
      <PlayerPanel />
    </section>
  )
}
