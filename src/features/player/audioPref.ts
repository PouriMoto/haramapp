import { useSyncExternalStore } from 'react'
import { readJson, writeJson } from '../../lib/storage'

/** صوت انتخاب‌شدهٔ هر دعا (شناسهٔ صوت)؛ فقط ترجیح شخصی روی همین دستگاه */
const key = (id: string) => `haram.audio.${id}`
const cache = new Map<string, string | null>()
const subs = new Set<() => void>()

export function getAudioPref(id: string): string | null {
  if (!cache.has(id)) {
    const v = readJson<unknown>(key(id), null)
    cache.set(id, typeof v === 'string' ? v : null)
  }
  return cache.get(id) ?? null
}

export function setAudioPref(id: string, audioId: string): void {
  cache.set(id, audioId)
  writeJson(key(id), audioId)
  subs.forEach((f) => f())
}

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export function useAudioPref(id: string): string | null {
  return useSyncExternalStore(subscribe, () => getAudioPref(id), () => null)
}
