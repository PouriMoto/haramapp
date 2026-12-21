import { useSyncExternalStore } from 'react'

/** نسخهٔ جدید برنامه آماده است (service worker در حالت waiting). */
let waiting: ServiceWorker | null = null
let dismissed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function markUpdateReady(sw: ServiceWorker): void { waiting = sw; dismissed = false; emit() }
export function dismissUpdate(): void { dismissed = true; emit() }

/** SKIP_WAITING می‌فرستد؛ با تعویض کنترل‌کننده صفحه یک‌بار بارگذاری مجدد می‌شود. */
export function applyUpdate(): void {
  if (!waiting) return
  let done = false
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!done) { done = true; window.location.reload() } })
  waiting.postMessage('SKIP_WAITING')
}

export function useUpdateReady(): boolean {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb) } },
    () => waiting !== null && !dismissed,
    () => false,
  )
}
