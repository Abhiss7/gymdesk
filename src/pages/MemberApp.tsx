import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { CalendarDays, LogOut, MessageCircle, Phone, RefreshCw } from 'lucide-react'
import { errMsg, sb } from '../lib/supabase'
import type { Day, PlanKey } from '../lib/types'
import { PLAN_LABEL, PLAN_MONTHS, addMonths, daysBetween, fmtDate, inr, openWa, ymd } from '../lib/utils'
import { Avatar, InstallButton, Logo, Spinner, WeekPlan } from '../lib/ui'

interface Portal {
  gym: { name: string; phone: string; logo_url: string | null; plan_prices: Record<PlanKey, number> }
  member: { name: string; phone: string; photo_url: string | null; plan: PlanKey; start_date: string; expiry_date: string; days_left: number }
  payments: { receipt_no: string; plan: PlanKey; amount: number; mode: string; paid_at: string; valid_till: string }[]
  attendance: string[]
  trainer: { name: string; phone: string; speciality: string } | null
  workout: { name: string; days: Day[] } | null
}

export default function MemberApp() {
  const nav = useNavigate()
  const [saved] = useState(() => JSON.parse(localStorage.getItem('gd_member') || 'null') as { code: string; phone: string } | null)
  const [d, setD] = useState<Portal | null>(null)
  const [error, setError] = useState('')
  const logout = () => { localStorage.removeItem('gd_member'); nav('/login?tab=member') }
  const load = useCallback(() => {
    if (saved) sb.rpc('member_portal', { p_gym_code: saved.code, p_phone: saved.phone }).then(r =>
      r.error ? setError(errMsg(r.error)) : r.data ? setD(r.data) : setError('Your membership was not found. Please log in again.'))
  }, [saved])
  useEffect(load, [load])
  if (!saved) return <Navigate to="/login?tab=member" replace />
  if (error) return <div className="center col"><p className="error-box">{error}</p><button className="btn" onClick={logout}>Back to login</button></div>
  if (!d) return <Spinner />

  const { member: m, gym } = d
  const total = Math.max(1, daysBetween(addMonths(m.expiry_date, -PLAN_MONTHS[m.plan]), m.expiry_date))
  const frac = Math.min(1, Math.max(0, m.days_left / total))
  const today = ymd(), [y, mo] = today.split('-').map(Number)
  const lead = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7
  const count = new Date(Date.UTC(y, mo, 0)).getUTCDate()
  const came = new Set(d.attendance.map(a => Number(ymd(a).slice(8))))
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'Asia/Kolkata' }).format(new Date())
  const todays = d.workout?.days.find(x => x.day === weekday)

  const month = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date())

  return <div className="member">
    <div className="row between wrap"><div><Logo name={gym.name} src={gym.logo_url} /><p className="mono muted">Code: {saved.code}</p></div>
      <div className="row"><InstallButton /><button className="btn ghost sm" onClick={load} aria-label="Refresh"><RefreshCw size={16} /></button><button className="btn ghost sm" onClick={logout}><LogOut size={16} /> Logout</button></div></div>
    <div className="card pass">
      <Avatar src={m.photo_url} name={m.name} size={76} />
      <div><span className="eyebrow">Member pass</span><h1>{m.name}</h1>
        <p className="muted">{PLAN_LABEL[m.plan]} · {m.days_left < 0 ? 'Expired on' : 'Expiry'} <b className="mono">{fmtDate(m.expiry_date)}</b></p></div>
      <div className={'ring' + (m.days_left < 0 ? ' red' : '')} style={{ '--p': frac * 100 } as React.CSSProperties}>
        <div><b>{Math.max(0, m.days_left)}</b><span>{m.days_left < 0 ? 'Expired' : 'days left'}</span></div>
      </div>
      <button className="btn" onClick={() => openWa(gym.phone, `Hi, I am ${m.name} (${m.phone}). I want to renew my ${PLAN_LABEL[m.plan]} membership at ${gym.name}. Fee: ${inr(gym.plan_prices[m.plan])}.`)}>
        <MessageCircle size={18} /> Renew on WhatsApp</button>
    </div>
    <div className="grid2">
      <div>
        <div className="card"><div className="row between"><span className="eyebrow">Today’s workout ({weekday})</span>{d.workout && <span className="muted">{d.workout.name}</span>}</div>
          {d.workout ? <>{todays ? <><h3>{todays.focus}</h3><p className="pre">{todays.exercises}</p></> : <p className="muted">{weekday} is a rest day. Recover well.</p>}
            <p className="muted week-title">Full Week Schedule</p><WeekPlan days={d.workout.days} today={weekday} /></>
            : <p className="muted">No workout plan assigned yet. Ask your gym.</p>}</div>
        {d.trainer && <div className="card row between"><div><h3>{d.trainer.name}</h3><p className="muted">Your trainer · {d.trainer.speciality}</p></div>
          {d.trainer.phone && <a className="btn ghost sm" href={`tel:+91${d.trainer.phone}`}><Phone size={16} /> Call</a>}</div>}
      </div>
      <div>
        <div className="card"><div className="row between"><h3><CalendarDays size={18} className="lime" /> {month}</h3><span className="mono lime">{came.size} check-in{came.size === 1 ? '' : 's'}</span></div>
          <div className="cal">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <b key={i}>{x}</b>)}
            {Array.from({ length: lead }, (_, i) => <span key={'e' + i} />)}
            {Array.from({ length: count }, (_, i) => <span key={i} className={(came.has(i + 1) ? 'on' : '') + (i + 1 === Number(today.slice(8)) ? ' today' : '')}>{i + 1}</span>)}</div></div>
        <div className="card"><h3>Payment History</h3>
          {d.payments.length === 0 && <p className="muted">No payments yet.</p>}
          {d.payments.map(p => <div className="list-row" key={p.receipt_no}><div><b>{PLAN_LABEL[p.plan]} · {p.mode}</b><span className="muted">{p.receipt_no} · Paid {fmtDate(p.paid_at)} · Till {fmtDate(p.valid_till)}</span></div><b className="mono lime">{inr(p.amount)}</b></div>)}</div>
      </div>
    </div>
  </div>
}
