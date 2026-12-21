/**
 * تأیید/رد پیام‌های درد و دل از طریق Apps Script (action: adminMessages / adminModerate).
 * ADMIN_TOKEN فقط در حافظهٔ همین تب نگه داشته می‌شود (ذخیره نمی‌شود)؛ در نشست ۷ به Worker منتقل می‌شود.
 * درخواست‌ها POST با text/plain هستند تا توکن در URL/لاگ نیاید و preflight رخ ندهد.
 */
export interface PendingMessage {
  id: string
  createdAt: string
  name: string
  message: string
}

export interface PendingList {
  items: PendingMessage[]
  total: number
}

type Fetch = typeof fetch

interface Opts { worker?: boolean }

async function call<T>(url: string, body: Record<string, unknown>, f: Fetch, o: Opts): Promise<T> {
  if (!url) throw new Error('آدرس Apps Script در data/site.json تنظیم نشده')
  let res: Response
  try {
    res = o.worker
      // حالت Worker: کوکی Access + هدر سفارشی؛ ADMIN_TOKEN را خود Worker اضافه می‌کند
      ? await f(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin': '1' }, body: JSON.stringify(body), credentials: 'include' })
      : await f(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' })
  } catch { throw new Error('اتصال برقرار نشد') }
  let j: { ok?: boolean; data?: T; error?: string }
  try { j = (await res.json()) as typeof j } catch { throw new Error('پاسخ سرور نامعتبر است') }
  if (!j.ok) throw new Error(j.error || 'خطای سرور')
  return j.data as T
}

/** حالت Worker: url = `${base}/admin-api/apps` و adminToken خالی؛ حالت مستقیم (قدیمی/dev): آدرس Apps Script + توکن */
export function createModeration(url: string, adminToken: string, f: Fetch = (...a) => fetch(...a), o: Opts = {}) {
  const tok = o.worker ? {} : { adminToken }
  return {
    list: () => call<PendingList>(url, { action: 'adminMessages', ...tok }, f, o),
    approve: (id: string) => call<null>(url, { action: 'adminModerate', ...tok, id, decision: 'approve' }, f, o),
    reject: (id: string) => call<null>(url, { action: 'adminModerate', ...tok, id, decision: 'reject' }, f, o),
  }
}
