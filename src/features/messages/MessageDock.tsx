import { useState, type FormEvent } from 'react'
import { IconSend } from '../../components/icons'
import { toast } from '../../components/toast'
import { usePresets } from '../../content/hooks'
import { ValidationError } from '../../data/errors'
import { usePostMessage } from '../../data/hooks/useMessages'

/**
 * نوار ثبت سریع (زرد) بالای نوار منوی صفحهٔ «درد و دل‌ها»: جمله‌های آماده با یک لمس + یک خط متن.
 * اگر کپچای Turnstile فعال باشد (نیاز به ویجت) یا کاربر نام/شماره بخواهد، فرم کامل باز می‌شود.
 */
export function MessageDock({ onOpenFull, captcha }: { onOpenFull(): void; captcha: boolean }) {
  const post = usePostMessage()
  const presets = usePresets().data ?? []
  const [text, setText] = useState('')
  const [err, setErr] = useState('')

  const done = (published: boolean) => { setText(''); setErr(''); toast(published ? 'ثبت شد و در لیست نمایش داده شد 🌹' : 'ثبت شد؛ پس از تأیید مدیر نمایش داده می‌شود', 'ok', 3500) }
  const send = (e: FormEvent) => {
    e.preventDefault()
    if (captcha) { onOpenFull(); return }
    setErr('')
    post.mutate({ message: text }, {
      onSuccess: (r) => done(r.status === 'published'),
      onError: (er) => setErr(er instanceof ValidationError ? er.message : 'ارسال انجام نشد؛ دوباره تلاش کنید'),
    })
  }
  const sendPreset = (id: string, t: string) => {
    if (captcha) { onOpenFull(); return }
    post.mutate({ message: t, presetId: id }, { onSuccess: (r) => done(r.status === 'published'), onError: () => setErr('ارسال انجام نشد؛ دوباره تلاش کنید') })
  }

  return (
    <div className="mdock" role="region" aria-label="ثبت سریع درد و دل">
      {presets.length > 0 && (
        <div className="mdock__chips" role="group" aria-label="جمله‌های آماده">
          {presets.map((p) => <button key={p.id} type="button" className="mdock__chip" disabled={post.isPending} onClick={() => sendPreset(p.id, p.text)}>{p.text}</button>)}
        </div>
      )}
      <form className="mdock__row" onSubmit={send} noValidate>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="درد و دلت را بنویس…" aria-label="متن درد و دل" enterKeyHint="send" />
        <button type="submit" className="mdock__go" disabled={post.isPending || text.trim().length < 3} aria-label="ارسال"><IconSend size={22} aria-hidden /></button>
        <button type="button" className="mdock__full" onClick={onOpenFull}>فرم کامل</button>
      </form>
      {err && <p className="mdock__err" role="alert">{err}</p>}
    </div>
  )
}
