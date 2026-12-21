import { useSyncExternalStore } from 'react'
import { ShareSheet } from '../features/help/ShareSheet'
import { getShareRequest, requestShareSheet, subscribeShare } from '../lib/share'

/** یک‌بار در AppLayout نصب می‌شود؛ شاخهٔ جایگزین shareLink را نشان می‌دهد. */
export function ShareFallback() {
  const r = useSyncExternalStore(subscribeShare, getShareRequest, () => null)
  return <ShareSheet open={!!r} onClose={() => requestShareSheet(null)} title={r?.title ?? ''} text={r?.text ?? ''} url={r?.url ?? ''} />
}
