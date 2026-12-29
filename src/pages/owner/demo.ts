import { must, sb } from '../../lib/supabase'
import type { Ctx } from './ctx'
import type { PlanKey } from '../../lib/types'
import { PLAN_MONTHS, addDays, addMonths, ymd } from '../../lib/utils'

const NAMES = ['Aarav Sharma', 'Priya Patil', 'Rohit Verma', 'Sneha Kulkarni', 'Vikram Singh', 'Anjali Mehta', 'Karan Malhotra', 'Pooja Nair', 'Amit Deshmukh', 'Neha Gupta', 'Suresh Yadav', 'Ritika Jain', 'Imran Shaikh', 'Kavita Joshi', 'Manish Tiwari']
// days until expiry: a mix of expired, due soon and active
const LEFT = [-20, -9, -2, 0, 1, 3, 6, 15, 24, 40, 55, 80, 120, 200, 300]

export async function loadDemo({ gym, workouts }: Ctx) {
  const g = gym.id, today = ymd()
  const existing = must(await sb.from('members').select('phone,is_demo').eq('gym_id', g))
  if (existing.some(m => m.is_demo)) throw new Error('Demo data is already loaded.')
  const taken = new Set(existing.map(m => m.phone))
  const trainers = must(await sb.from('trainers').insert([
    { gym_id: g, name: 'Rahul Pawar', phone: '9000000091', speciality: 'Strength', is_demo: true },
    { gym_id: g, name: 'Simran Kaur', phone: '9000000092', speciality: 'Weight loss', is_demo: true }]).select())
  const rows = NAMES.map((name, i) => {
    const plan = (['1m', '3m', '6m', '12m'] as PlanKey[])[i < 9 ? i % 2 : i % 4]
    const expiry_date = addDays(today, LEFT[i])
    return { gym_id: g, name, phone: String(9000000001 + i), gender: /^(Priya|Sneha|Anjali|Pooja|Neha|Ritika|Kavita)/.test(name) ? 'Female' : 'Male',
      age: 19 + (i * 7) % 26, plan, fee: gym.plan_prices[plan], start_date: addMonths(expiry_date, -PLAN_MONTHS[plan]), expiry_date,
      trainer_id: trainers[i % 2].id, workout_plan_id: workouts[i % (workouts.length || 1)]?.id ?? null, is_demo: true }
  }).filter(r => !taken.has(r.phone))
  const members = must(await sb.from('members').insert(rows).select())
  const stamp = Date.now().toString(36).slice(-4).toUpperCase()
  // one payment per member, spread across the last 6 months
  must(await sb.from('payments').insert(members.map((m, i) => {
    const ago = Math.min((i % 6) * 30 + (i % 3), 170)
    return { gym_id: g, member_id: m.id, member_name: m.name, member_phone: m.phone, receipt_no: `DEMO-${stamp}-${i + 1}`, plan: m.plan, amount: m.fee,
      mode: ['UPI', 'Cash', 'Card'][i % 3], paid_at: new Date(Date.now() - ago * 86400000).toISOString(), valid_till: m.expiry_date, is_demo: true }
  })))
  must(await sb.from('attendance').insert(members.filter(m => m.expiry_date >= today).flatMap((m, i) =>
    [0, 1, 2, 4, 6, 9].filter(d => (d + i) % 3 !== 0).map(d => ({ gym_id: g, member_id: m.id, is_demo: true, checked_in_at: new Date(Date.now() - d * 86400000 - i * 600000).toISOString() })))))
}

export async function clearDemo(gymId: string) {
  for (const table of ['attendance', 'payments', 'members', 'trainers'])
    must(await sb.from(table).delete().eq('gym_id', gymId).eq('is_demo', true))
}
