import type { Gym, Member, PlanKey } from './types'
export const PLAN_LABEL: Record<PlanKey, string> = { '1m': '1 Month', '3m': '3 Months', '6m': '6 Months', '12m': '12 Months' }
export const PLAN_MONTHS: Record<PlanKey, number> = { '1m': 1, '3m': 3, '6m': 6, '12m': 12 }
export const SAAS_PRICE = { basic: 499, pro: 999 } as const
export const inr = (n: number) => '₹' + Math.round(Number(n)).toLocaleString('en-IN')
const IST = 'Asia/Kolkata'
export const ymd = (d: Date | string = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: IST }).format(new Date(d))
export const fmtDate = (v: string | Date | null) => {
  if (!v) return '—'
  const s = typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : ymd(v)
  const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`
}
export const fmtTime = (v: string) => new Date(v).toLocaleTimeString('en-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit' })
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
export const daysLeft = (expiry: string) => daysBetween(ymd(), expiry)
export const addDays = (s: string, n: number) => new Date(Date.parse(s) + n * 86400000).toISOString().slice(0, 10)
/** Same month arithmetic as Postgres: 31 Jan + 1 month = 28 Feb. */
export function addMonths(s: string, n: number) {
  const [y, m, d] = s.split('-').map(Number)
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10)
}
export type MStatus = 'active' | 'due' | 'expired'
export const statusOf = (m: Pick<Member, 'expiry_date'>): MStatus => { const d = daysLeft(m.expiry_date); return d < 0 ? 'expired' : d <= 3 ? 'due' : 'active' }
export function statusText(m: Pick<Member, 'expiry_date'>) {
  const d = daysLeft(m.expiry_date)
  return d < 0 ? `Expired (${-d}d ago)` : d === 0 ? 'Due today' : d <= 3 ? `Due in ${d}d` : `Active (${d}d left)`
}
export function gymState(g: Gym): { state: Gym['status']; days: number } {
  const end = g.status === 'active' ? g.plan_ends_at : g.trial_ends_at
  const left = end ? Math.ceil((Date.parse(end) - Date.now()) / 86400000) : 0
  if (g.status === 'suspended') return { state: 'suspended', days: 0 }
  if ((g.status === 'trial' || g.status === 'active') && left > 0) return { state: g.status, days: left }
  return { state: 'expired', days: 0 }
}
export const cleanPhone = (p: string) => p.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')
export const validPhone = (p: string) => /^[6-9]\d{9}$/.test(p)
export const waLink = (phone: string, text: string) => `https://wa.me/91${cleanPhone(phone)}?text=${encodeURIComponent(text)}`
export const openWa = (phone: string, text: string) => window.open(waLink(phone, text), '_blank', 'noopener')
export const remind = (gym: Gym, m: Member) => openWa(m.phone, `Hi ${m.name}, your ${PLAN_LABEL[m.plan]} membership at ${gym.gym_name} ${daysLeft(m.expiry_date) < 0 ? 'expired' : 'expires'} on ${fmtDate(m.expiry_date)}. Please renew to continue your workouts. Fee: ${inr(gym.plan_prices[m.plan])}. Thank you! 💪`)
export function monthKeys(n: number) {
  const [y, m] = ymd().split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1))
    return { key: d.toISOString().slice(0, 7), label: d.toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' }) }
  })
}
