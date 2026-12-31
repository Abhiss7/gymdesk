import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, MessageCircle, Plus, ScanLine } from 'lucide-react'
import { useOwner } from './ctx'
import { PLAN_LABEL, daysLeft, fmtDate, fmtTime, inr, monthKeys, remind, ymd } from '../../lib/utils'
import { Avatar, Bars, CopyCode, Counter, Empty } from '../../lib/ui'
import { Badge } from './Members'

export default function Dashboard() {
  const { gym, members, payments, attendance } = useOwner()
  const months = monthKeys(6)
  const income = months.map(m => ({ label: m.label, value: payments.filter(p => ymd(p.paid_at).startsWith(m.key)).reduce((s, p) => s + Number(p.amount), 0) }))
  const soon = members.filter(m => { const d = daysLeft(m.expiry_date); return d >= 0 && d <= 7 }).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))
  const byId = new Map(members.map(m => [m.id, m]))
  const stats = [
    ['Active Members', members.filter(m => daysLeft(m.expiry_date) >= 0).length, String, '', 'Current valid plans', '/app/members'],
    ['Fees Due Today', members.filter(m => daysLeft(m.expiry_date) === 0).length, String, 'amber', 'Open fee queue', '/app/fees'],
    ['Expired Members', members.filter(m => daysLeft(m.expiry_date) < 0).length, String, 'red', 'Send reminders', '/app/fees'],
    ['This Month Income', income[5].value, inr, 'lime', 'View reports', '/app/reports'],
  ] as const
  return <>
    <div className="page-head">
      <div className="row">{gym.logo_url && <img className="avatar" src={gym.logo_url} alt="" width={52} height={52} />}
        <div><h1>{gym.gym_name}</h1><CopyCode className="pill lime" label="Gym Code" code={gym.gym_code} /></div></div>
      <Link className="btn" to="/app/members?add=1"><Plus size={18} /> Add Member</Link>
    </div>
    <div className="stats">{stats.map(([label, value, format, color, hint, to]) => <Link className="card stat" key={label} to={to}><span>{label}</span><b className={'mono ' + color}><Counter value={value} format={format} /></b><span className="row">{hint} <ArrowRight size={13} /></span></Link>)}</div>
    {members.length === 0 && <div className="card ready row between wrap"><div><h3>Your gym desk is ready</h3><p className="muted">Add your first member, or load 15 sample members in Settings to explore reports and check-ins.</p></div>
      <div className="row wrap"><Link className="btn sm" to="/app/members?add=1">Add First Member</Link><Link className="btn ghost sm" to="/app/settings">Load Demo Data</Link></div></div>}
    <div className="grid2 wide-left">
      <div className="card"><div className="row between"><h3>Last 6 Months Income</h3><Link className="lime small-link" to="/app/reports">Full Report <ArrowRight size={14} /></Link></div>
        <p className="muted">Total collected across UPI, Cash & Card</p><Bars data={income} format={inr} /></div>
      <div className="card"><div className="row between"><h3><CalendarClock size={18} className="amber" /> Expiring in Next 7 Days</h3><Link className="muted" to="/app/fees">Manage Fees</Link></div>
        {soon.length === 0 && <Empty text="No memberships expiring in the next 7 days." />}
        {soon.map(m => { const d = daysLeft(m.expiry_date); return <div className="list-row" key={m.id}>
          <div><Link to={`/app/members/${m.id}`}><b>{m.name}</b></Link><span className="muted">{PLAN_LABEL[m.plan]} · {d === 0 ? <span className="amber">Expires today</span> : `In ${d} day${d === 1 ? '' : 's'}`}</span></div>
          <button className="btn wa sm" aria-label={`Remind ${m.name} on WhatsApp`} onClick={() => remind(gym, m)}><MessageCircle size={15} /> Remind</button></div> })}</div>
    </div>
    <div className="card"><div className="row between wrap"><h3><ScanLine size={18} className="lime" /> Recent Check-ins</h3><Link className="btn ghost sm" to="/app/checkin">Launch Check-in Kiosk</Link></div>
      {attendance.length === 0 && <Empty text="No check-ins yet. Open the Check-in Desk to let members type their phone number." />}
      <div className="checkins">{attendance.slice(0, 9).map(a => { const m = byId.get(a.member_id); return m && <Link className="mini" key={a.id} to={`/app/members/${m.id}`}><Avatar src={m.photo_url} name={m.name} size={36} />
        <div><b>{m.name}</b><span className="muted">{fmtDate(a.checked_in_at)}, {fmtTime(a.checked_in_at)}</span></div><Badge m={m} /></Link> })}</div></div>
  </>
}
