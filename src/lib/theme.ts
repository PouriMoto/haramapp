import { readJson, writeJson } from './storage'

export type Theme = 'light' | 'dark'
const KEY = 'haram.theme'

export function currentTheme(): Theme {
  const st = readJson<{ theme?: string } | null>('haram.settings', null)
  if (st?.theme === 'light' || st?.theme === 'dark') return st.theme
  if (st?.theme === 'system') return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  const saved = readJson<Theme | null>(KEY, null)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(t: Theme = currentTheme()) {
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0e1a1c' : '#00838f')
}

export function toggleTheme(): Theme {
  const next: Theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
  writeJson(KEY, next)
  const st = readJson<Record<string, unknown> | null>('haram.settings', null)
  if (st) writeJson('haram.settings', { ...st, theme: next }) // با تنظیمات سراسری هماهنگ بماند
  applyTheme(next)
  return next
}
