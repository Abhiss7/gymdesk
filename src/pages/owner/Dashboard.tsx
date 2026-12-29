import { Link } from 'react-router-dom'
import { Users, Clock, UserX, IndianRupee, Copy, Plus } from 'lucide-react'
import { useOwner } from './ctx'
import { daysLeft, fmtDate, fmtTime, inr, monthKeys, ymd } from '../../lib/utils'
import { Avatar, Bars, Counter, Empty, useToast } from '../../lib/ui'

export default function Dashboard() {
  const { gym, members, payments, attendance } = useOwner()
  const toast = useToast()
  const months = monthKeys(6)
  const income = months.map(m => ({ label: m.label, value: payments.filter(p => ymd(p.paid_at).startsWith(m.key)).reduce((s, p) => s + Number(p.amount), 0) }))
  const soon = members.filter(m => { const d = daysLeft(m.expiry_date); return d >= 0 && d <= 7 }).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))
  const byId = new Map(members.map(m => [m.id, m]))
  const stats = [
    ['Active Members', members.filter(m => daysLeft(m.expiry_date) >= 0).length, Users, String],
    ['Fees Due Today', members.filter(m => daysLeft(m.expiry_date) === 0).length, Clock, String],
    ['Expired Members', members.filter(m => daysLeft(m.expiry_date) < 0).length, UserX, String],
    ['This Month Income', income[5].value, IndianRupee, inr],
  ] as const
  return <>
    <div className="page-head">
      <div className="row">{gym.logo_url && <img className="avatar" src={gym.logo_url} alt="" width={52} height={52} />}
        <div><h1>{gym.gym_name}</h1>
          <button className="pill lime" onClick={() => navigator.clipboard.writeText(gym.gym_code).then(() => toast('Gym Code copied'))}>Gym Code: {gym.gym_code} <Copy size={12} /></button></div></div>
      <Link className="btn" to="/app/members?add=1"><Plus size={18} /> Add Member</Link>
    </div>
    <div className="stats">{stats.map(([label, value, I, format]) => <div className="card stat" key={label}><I size={20} /><span>{label}</span><b><Counter value={value} format={format} /></b></div>)}</div>
    <div className="card"><h3>Income — last 6 months</h3><Bars data={income} format={inr} /></div>
    <div className="grid2">
      <div className="card"><h3>Expiring in next 7 days</h3>
        {soon.length === 0 && <Empty text="Nobody is expiring this week." />}
        {soon.map(m => <Link className="list-row" key={m.id} to={`/app/members/${m.id}`}><Avatar src={m.photo_url} name={m.name} />
          <div><b>{m.name}</b><span className="muted">{fmtDate(m.expiry_date)}</span></div><span className="badge due">{daysLeft(m.expiry_date) === 0 ? 'Today' : daysLeft(m.expiry_date) + ' d'}</span></Link>)}</div>
      <div className="card"><h3>Recent check-ins</h3>
        {attendance.length === 0 && <Empty text="No check-ins yet." />}
        {attendance.slice(0, 8).map(a => { const m = byId.get(a.member_id); return m && <Link className="list-row" key={a.id} to={`/app/members/${m.id}`}><Avatar src={m.photo_url} name={m.name} />
          <div><b>{m.name}</b><span className="muted">{fmtDate(a.checked_in_at)} · {fmtTime(a.checked_in_at)}</span></div></Link> })}</div>
    </div>
  </>
}
