import { beforeEach, describe, expect, it, vi } from 'vitest'
import { audioChoices, audioSubtitle, audioTrackId, pickAudio } from '../src/content/audio'
import { getAudioPref, setAudioPref } from '../src/features/player/audioPref'

const A = (n: number) => `https://file.erfan.ir/f/${n}.mp3`
const multi = {
  id: 'komeil', audio: A(2), audioMode: 'reciters' as const,
  audios: [{ id: 'a1', label: 'سماواتی', reciter: 'سماواتی', src: A(2), default: true }, { id: 'a2', label: 'فانی', src: A(3) }],
}

describe('چند صوت دعا (منطق خالص)', () => {
  it('دعای قدیمی با فقط audio یک گزینه دارد؛ بدون صوت هیچ', () => {
    expect(audioChoices({ id: 'x', audio: A(1) })).toHaveLength(1)
    expect(audioChoices({ id: 'x' })).toEqual([])
    expect(pickAudio({ id: 'x' }, null)).toBeUndefined()
  })
  it('انتخاب: ترجیح معتبر ← پیش‌فرض؛ ترجیحِ منقضی نادیده گرفته می‌شود', () => {
    expect(pickAudio(multi, 'a2')?.src).toBe(A(3))
    expect(pickAudio(multi, null)?.src).toBe(A(2))
    expect(pickAudio(multi, 'zzz')?.src).toBe(A(2))
  })
  it('شناسهٔ Track: پیش‌فرض همان prayer:<id> قدیمی (علاقه‌مندی/ادامهٔ پخش نشکند)', () => {
    expect(audioTrackId(multi, multi.audios[0])).toBe('prayer:komeil')
    expect(audioTrackId(multi, multi.audios[1])).toBe('prayer:komeil#a2')
  })
  it('زیرعنوان: قاری یا «بخش n از N»', () => {
    expect(audioSubtitle(multi, multi.audios[0], 0)).toBe('سماواتی')
    expect(audioSubtitle(multi, multi.audios[1], 1)).toBe('فانی')
    const parts = { ...multi, audioMode: 'parts' as const }
    expect(audioSubtitle(parts, multi.audios[1], 1)).toMatch(/^بخش ۲ از ۲ — فانی/)
  })
})

describe('ترجیح صوت (localStorage)', () => {
  const mem = new Map<string, string>()
  beforeEach(() => {
    mem.clear()
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })
  })
  it('ذخیره و خواندن', () => {
    expect(getAudioPref('p-' + Math.random())).toBeNull()
    setAudioPref('keep', 'a3')
    expect(getAudioPref('keep')).toBe('a3')
    expect(mem.get('haram.audio.keep')).toBe('"a3"')
  })
})
