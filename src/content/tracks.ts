import type { Track } from '../features/player/context'
import { audioChoices, audioSubtitle, audioTrackId, pickAudio } from './audio'
import { resolveMedia } from './hooks'
import type { AudioChoice, Music, Prayer } from './types'

export function musicTrack(m: Music): Track {
  return { id: `music:${m.id}`, title: m.title, subtitle: m.artist || 'نوای معنوی', src: resolveMedia(m.src), cover: m.cover ? resolveMedia(m.cover) : undefined }
}

/** Track یکی از صوت‌های دعا */
export function prayerAudioTrack(p: Prayer, a: AudioChoice): Track {
  const i = audioChoices(p).findIndex((x) => x.id === a.id)
  return { id: audioTrackId(p, a), title: p.title, subtitle: audioSubtitle(p, a, Math.max(0, i)), src: resolveMedia(a.src) }
}

/** Track صوتِ انتخاب‌شده (یا پیش‌فرض) */
export function prayerTrack(p: Prayer, pref: string | null = null): Track | undefined {
  const a = pickAudio(p, pref)
  return a ? prayerAudioTrack(p, a) : undefined
}

/** همهٔ صوت‌های دعا به‌ترتیب (برای صف «پخش همهٔ بخش‌ها») */
export function prayerTracks(p: Prayer): Track[] {
  return audioChoices(p).map((a) => prayerAudioTrack(p, a))
}
