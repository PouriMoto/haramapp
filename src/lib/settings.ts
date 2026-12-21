import { useSyncExternalStore } from 'react'
import { readJson, writeJson } from './storage'
import { applyTheme, type Theme } from './theme'

/** تنظیمات سراسری ظاهر؛ فقط راحتی شخصی روی همین دستگاه (localStorage). */
export type ThemePref = 'system' | Theme
export type FontPref = 'vazir' | 'naskh' | 'system'
export interface Settings { theme: ThemePref; font: FontPref; ui: number }

export const UI_SCALES = [0.9, 1, 1.1, 1.25] as const
export const DEFAULTS: Settings = { theme: 'system', font: 'vazir', ui: 1 }
const KEY = 'haram.settings'
const LEGACY_THEME = 'haram.theme'

export function sanitize(v: unknown): Settings {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  return {
    theme: o.theme === 'light' || o.theme === 'dark' || o.theme === 'system' ? o.theme : DEFAULTS.theme,
    font: o.font === 'vazir' || o.font === 'naskh' || o.font === 'system' ? o.font : DEFAULTS.font,
    ui: typeof o.ui === 'number' && (UI_SCALES as readonly number[]).includes(o.ui) ? o.ui : DEFAULTS.ui,
  }
}

function load(): Settings {
  const s = sanitize(readJson<unknown>(KEY, null))
  const legacy = readJson<unknown>(LEGACY_THEME, null) // کلید قدیمی دکمهٔ ماه/خورشید
  if (readJson<unknown>(KEY, null) === null && (legacy === 'light' || legacy === 'dark')) s.theme = legacy
  return s
}

let state: Settings = load()
const ls = new Set<() => void>()

const FAMILY: Record<FontPref, string> = {
  vazir: "'Vazirmatn Variable', system-ui, sans-serif",
  naskh: "'Noto Naskh Arabic Variable', 'Vazirmatn Variable', serif",
  system: "system-ui, 'Segoe UI', Tahoma, sans-serif",
}

/** اعمال روی <html>؛ فونت نسخ فقط وقتی انتخاب شود بارگذاری می‌شود. */
export function applySettings(s: Settings = state): void {
  const root = document.documentElement
  root.style.setProperty('--font', FAMILY[s.font])
  root.style.fontSize = `${s.ui * 100}%`
  if (s.font === 'naskh') void import('@fontsource-variable/noto-naskh-arabic')
  if (s.theme === 'system') applyTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  else applyTheme(s.theme)
}

export function setSettings(patch: Partial<Settings>): void {
  state = sanitize({ ...state, ...patch })
  writeJson(KEY, state)
  applySettings(state)
  ls.forEach((l) => l())
}

export const getSettings = (): Settings => state
export function useSettings(): Settings {
  return useSyncExternalStore((cb) => { ls.add(cb); return () => { ls.delete(cb) } }, () => state, () => DEFAULTS)
}
