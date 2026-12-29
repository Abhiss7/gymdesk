import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config'
export const configured = /^https?:\/\//.test(SUPABASE_URL)
export const sb = createClient(configured ? SUPABASE_URL : 'http://localhost:1', configured ? SUPABASE_ANON_KEY : 'x')

export function errMsg(e: unknown): string {
  const m = (e as { message?: string })?.message || String(e)
  if (/row-level security/i.test(m)) return 'Not allowed. Your GymDesk trial or plan may have ended — please renew in Subscription.'
  if (/members_gym_id_phone/i.test(m)) return 'A member with this phone number already exists.'
  if (/payment_requests_one_pending/i.test(m)) return 'You already have a payment request waiting for approval.'
  if (/invalid login/i.test(m)) return 'Wrong email or password.'
  if (/already registered/i.test(m)) return 'This email is already registered. Please log in.'
  if (/failed to fetch|network/i.test(m)) return 'No internet connection, or the Supabase URL is wrong.'
  return m
}
export function must<T>(r: { data: T; error: unknown }): NonNullable<T> {
  if (r.error) throw r.error
  return r.data as NonNullable<T>
}
/** Supabase returns at most 1000 rows per request, so read in pages. */
export async function fetchAll<T>(q: () => { range: (a: number, b: number) => PromiseLike<{ data: unknown; error: unknown }> }): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const rows = must(await q().range(from, from + 999)) as T[]
    out.push(...rows)
    if (rows.length < 1000) return out
  }
}
export async function uploadImage(userId: string, file: File): Promise<string> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, 800 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const blob = await new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Could not read image'))), 'image/jpeg', 0.85))
  const path = `${userId}/${crypto.randomUUID()}.jpg`
  must(await sb.storage.from('gym-media').upload(path, blob, { contentType: 'image/jpeg' }))
  return sb.storage.from('gym-media').getPublicUrl(path).data.publicUrl
}
