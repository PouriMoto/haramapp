import { useEffect, useSyncExternalStore } from 'react'

/** وقتی صفحهٔ یک دعا «پلیر چسبان» خودش را نشان می‌دهد، MiniPlayer سراسری باید پنهان شود (نه دو پلیر هم‌زمان). */
let n = 0
const ls = new Set<() => void>()
const emit = () => ls.forEach((l) => l())

export function useDockClaim(active: boolean): void {
  useEffect(() => {
    if (!active) return
    n++; emit()
    return () => { n--; emit() }
  }, [active])
}

export function useDocked(): boolean {
  return useSyncExternalStore((cb) => { ls.add(cb); return () => { ls.delete(cb) } }, () => n > 0, () => false)
}
