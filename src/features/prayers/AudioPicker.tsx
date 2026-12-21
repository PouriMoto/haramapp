import { IconCheck, IconPlayerPlayFilled } from '../../components/icons'
import { Sheet } from '../../components/Sheet'
import { audioChoices, pickAudio } from '../../content/audio'
import { prayerAudioTrack, prayerTracks } from '../../content/tracks'
import type { Prayer } from '../../content/types'
import { usePlayer } from '../player/context'
import { setAudioPref, useAudioPref } from '../player/audioPref'

/** انتخاب صوت دعا (قاری یا بخش). انتخاب = ذخیره + پخش فوری. */
export function AudioPicker({ prayer, open, onClose }: { prayer: Prayer; open: boolean; onClose(): void }) {
  const { play } = usePlayer()
  const pref = useAudioPref(prayer.id)
  const choices = audioChoices(prayer)
  const selected = pickAudio(prayer, pref)
  const parts = prayer.audioMode === 'parts'

  const choose = (id: string) => {
    const a = choices.find((x) => x.id === id)
    if (!a) return
    setAudioPref(prayer.id, id)
    play(prayerAudioTrack(prayer, a), parts ? prayerTracks(prayer) : undefined)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={parts ? 'بخش‌های صوتی' : 'انتخاب قاری'}>
      <p className="muted">{parts ? 'این دعا در چند بخش خوانده شده است؛ هر بخش را جدا یا همه را پشت‌سرهم بشنوید.' : `${choices.length.toLocaleString('fa-IR')} صوت برای این دعا هست؛ هر کدام را بزنید تا پخش شود.`}</p>
      {parts && choices.length > 1 && (
        <button type="button" className="btn btn--block btn--icon" onClick={() => choose(choices[0].id)}>
          <IconPlayerPlayFilled size={18} aria-hidden /> پخش همهٔ بخش‌ها پشت‌سرهم
        </button>
      )}
      <ul className="audio-list">
        {choices.map((a, i) => (
          <li key={a.id}>
            <button type="button" className={a.id === selected?.id ? 'audio-opt audio-opt--on' : 'audio-opt'} onClick={() => choose(a.id)} aria-pressed={a.id === selected?.id}>
              <span className="audio-opt__n" aria-hidden>{(i + 1).toLocaleString('fa-IR')}</span>
              <span className="audio-opt__t">{parts ? a.label : (a.reciter ?? a.label)}{a.default && <small> · پیش‌فرض</small>}</span>
              {a.id === selected?.id && <IconCheck size={18} aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
