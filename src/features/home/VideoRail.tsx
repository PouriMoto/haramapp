import { HScroller } from '../../components/HScroller'
import type { VideoItem } from '../../content/types'
import { VideoTile } from '../videos/VideoTile'
import { useVideoDialog } from '../videos/useVideoDialog'

/** ردیف افقی ویدیو + پنجرهٔ پخش مشترک */
export function VideoRail({ videos, moreTo, label = 'ویدیوها' }: { videos: readonly VideoItem[]; moreTo?: string; label?: string }) {
  const vp = useVideoDialog()
  return (
    <>
      <HScroller label={label} moreTo={moreTo}>
        {videos.map((v) => <VideoTile key={v.id} video={v} onPlay={vp.open} />)}
      </HScroller>
      {vp.dialog}
    </>
  )
}
