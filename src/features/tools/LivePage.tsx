import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { IconChevronRight, IconExternalLink } from '../../components/icons'
import { ListState } from '../../components/ListState'
import { useManifest } from '../../content/hooks'

/** پخش زندهٔ HLS: Safari/iOS بومی، بقیه با hls.js (بارگذاری تنبل). خطا (CORS/قطع پخش) → پیام و لینک مستقیم. */
function Player({ url }: { url: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    const v = ref.current
    if (!v) return
    let hls: { destroy(): void } | undefined
    let dead = false
    const fail = () => { if (!dead) setErr(true) }
    if (v.canPlayType('application/vnd.apple.mpegurl')) { v.src = url; v.addEventListener('error', fail); void v.play().catch(() => undefined) }
    else {
      void import('hls.js').then(({ default: Hls }) => {
        if (dead) return
        if (!Hls.isSupported()) return fail()
        const h = new Hls()
        hls = h
        h.on(Hls.Events.ERROR, (_e, d) => { if (d.fatal) fail() })
        h.loadSource(url)
        h.attachMedia(v)
        void v.play().catch(() => undefined)
      }).catch(fail)
    }
    return () => { dead = true; hls?.destroy(); v.removeEventListener('error', fail) }
  }, [url])
  return (
    <>
      <video ref={ref} className="live-video" controls playsInline />
      {err && <p className="list-state list-state--msg" role="alert">پخش در برنامه ممکن نشد (ممکن است پخش قطع باشد یا مرورگر اجازه ندهد). <a href={url} target="_blank" rel="noopener noreferrer">لینک مستقیم پخش</a></p>}
    </>
  )
}

export function LivePage() {
  const m = useManifest()
  const [sel, setSel] = useState(0)
  const [on, setOn] = useState(false)
  const list = m.data?.streams ?? []
  const cur = list[sel]
  return (
    <section>
      <Link to="/" className="back-link"><IconChevronRight size={18} aria-hidden /> بازگشت</Link>
      <h2 className="page-title">پخش زنده</h2>
      <ListState loading={m.isPending} error={m.isError} empty={list.length === 0} emptyText="هنوز پخش زنده‌ای ثبت نشده است." onRetry={() => void m.refetch()}>
        <div className="tabs" role="tablist">
          {list.map((s, i) => <button key={s.id} role="tab" type="button" aria-selected={i === sel} className={i === sel ? 'tab tab--on' : 'tab'} onClick={() => { setSel(i); setOn(false) }}>{s.title}</button>)}
        </div>
        {cur && (on
          ? <Player key={cur.id} url={cur.hls} />
          : <button type="button" className="live-start" onClick={() => setOn(true)}><strong>▶ شروع پخش زنده</strong><small>{cur.title}</small></button>)}
        <p className="muted site-note">برای صرفه‌جویی در اینترنت، پخش فقط با زدن دکمه شروع می‌شود. این پخش‌ها متعلق به آستان‌های مقدس‌اند و ممکن است گاهی قطع باشند.</p>
        {cur && <a className="btn btn--outline btn--icon" href={cur.hls} target="_blank" rel="noopener noreferrer"><IconExternalLink size={16} aria-hidden /> لینک مستقیم پخش</a>}
      </ListState>
    </section>
  )
}
