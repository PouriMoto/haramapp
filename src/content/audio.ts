// منطق خالص «چند صوت» برای دعا (بدون React/env؛ قابل تست).
import type { AudioChoice, Prayer } from './types'

type P = Pick<Prayer, 'id' | 'audio' | 'audios' | 'audioMode'>

/** همهٔ صوت‌های قابل‌انتخاب؛ دعای قدیمی با فقط `audio` یک گزینهٔ «صوت اصلی» دارد */
export function audioChoices(p: P): AudioChoice[] {
  if (p.audios && p.audios.length > 0) return p.audios
  return p.audio ? [{ id: 'a1', label: 'صوت اصلی', src: p.audio, default: true }] : []
}

/** انتخاب کاربر (اگر هنوز معتبر است) ← پیش‌فرض ← اولین */
export function pickAudio(p: P, pref: string | null): AudioChoice | undefined {
  const l = audioChoices(p)
  return l.find((a) => a.id === pref) ?? l.find((a) => a.src === p.audio) ?? l.find((a) => a.default) ?? l[0]
}

/** صوت پیش‌فرض همان شناسهٔ قدیمی `prayer:<id>` را دارد (علاقه‌مندی/ادامهٔ پخش نشکند)؛ بقیه `prayer:<id>#<audioId>` */
export function audioTrackId(p: P, a: AudioChoice): string {
  const def = p.audio ?? audioChoices(p).find((x) => x.default)?.src
  return a.src === def ? `prayer:${p.id}` : `prayer:${p.id}#${a.id}`
}

/** برچسب کوتاه برای زیرعنوان پلیر */
export function audioSubtitle(p: P, a: AudioChoice, index: number): string {
  if (p.audioMode === 'parts') return `بخش ${(index + 1).toLocaleString('fa-IR')} از ${audioChoices(p).length.toLocaleString('fa-IR')} — ${a.label}`.slice(0, 90)
  return a.reciter ?? a.label
}
