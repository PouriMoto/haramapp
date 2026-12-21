import { useSyncExternalStore } from 'react'

export type ToastKind = 'info' | 'ok' | 'warn'
export interface ToastAction { label: string; run(): void }
export interface ToastItem { id: number; text: string; kind: ToastKind; action?: ToastAction }

let current: ToastItem | null = null
let seq = 0
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function show(item: Omit<ToastItem, 'id'>, ms: number) {
  current = { id: ++seq, ...item }
  clearTimeout(timer)
  timer = setTimeout(() => { current = null; emit() }, ms)
  emit()
}

/**
 * پیام کوتاه و گذرا برای هر اکشن کاربر؛ از هر جا (حتی خارج از React) صدا زده می‌شود.
 * تا وقتی پیامِ دارای دکمه (مثلاً «بازگردانی») روی صفحه است، پیام‌های info/ok نادیده گرفته می‌شوند
 * تا مهلت بازگردانی کوتاه نشود؛ هشدار (warn) همیشه نشان داده می‌شود.
 */
export function toast(text: string, kind: ToastKind = 'info', ms = 2600): void {
  if (current?.action && kind !== 'warn') return
  show({ text, kind }, ms)
}

/** پیام با دکمه؛ اجرای دکمه پیام را می‌بندد. مهلت پیش‌فرض ۵ ثانیه. */
export function toastAction(text: string, action: ToastAction, opts: { kind?: ToastKind; ms?: number } = {}): void {
  const { kind = 'info', ms = 5000 } = opts
  const run = () => { action.run(); if (current?.action) { current = null; clearTimeout(timer); emit() } }
  show({ text, kind, action: { label: action.label, run } }, ms)
}

export function useToast(): ToastItem | null {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb) } },
    () => current,
    () => null,
  )
}
