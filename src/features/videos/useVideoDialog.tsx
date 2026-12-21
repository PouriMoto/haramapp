import { useCallback, useState, type ReactNode } from 'react'
import { Sheet } from '../../components/Sheet'
import type { VideoItem } from '../../content/types'
import { useOnline } from '../../lib/online'
import { usePlayer } from '../player/context'
import { aparatEmbed } from './aparat'

/**
 * پخش ویدیو در پنجرهٔ بالاآمده: لمس کارت → پنجره باز و پخش شروع می‌شود (iframe فقط همان‌موقع ساخته می‌شود).
 * برای جلوگیری از تداخل، با باز شدن ویدیو صوتِ در حال پخش متوقف می‌شود.
 */
export function useVideoDialog(): { open(v: VideoItem): void; dialog: ReactNode } {
  const [video, setVideo] = useState<VideoItem | null>(null)
  const { pause } = usePlayer()
  const online = useOnline()
  const open = useCallback((v: VideoItem) => { pause(); setVideo(v) }, [pause])
  const dialog = (
    <Sheet open={video !== null} onClose={() => setVideo(null)} title={video?.title ?? 'ویدیو'}>
      {video && (online ? (
        <div className="video-dlg">
          <div className="video__frame"><iframe src={aparatEmbed(video.aparat, true)} title={video.title} allow="autoplay; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>
          <a className="btn btn--outline" href={`https://www.aparat.com/v/${video.aparat}`} target="_blank" rel="noopener noreferrer">باز کردن در آپارات</a>
        </div>
      ) : <p className="list-state list-state--msg">برای دیدن ویدیو به اینترنت نیاز است.</p>)}
    </Sheet>
  )
  return { open, dialog }
}
