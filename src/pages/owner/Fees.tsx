import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, Wallet } from 'lucide-react'
import type { Member } from '../../lib/types'
import { PLAN_LABEL, daysLeft, fmtDate, inr, openWa, statusOf } from '../../lib/utils'
import { Avatar, Empty } from '../../lib/ui'
import { useOwner } from './ctx'
import { PayModal } from './PayModal'

export default function Fees() {
  const { gym, members } = useOwner()
  const [paying, setPaying] = useState<Member | null>(null)
  const list = members.filter(m => statusOf(m) !== 'active').sort((a, b) => b.expiry_date.localeCompare(a.expiry_date))
  return <>
    <div className="page-head"><h1>Fees</h1><span className="pill lime">{list.length} due · {inr(list.reduce((s, m) => s + gym.plan_prices[m.plan], 0))}</span></div>
    {list.length === 0 && <Empty text="All fees are up to date. 🎉" />}
    {list.map(m => {
      const d = daysLeft(m.expiry_date), amount = gym.plan_prices[m.plan]
      return <div className="card fee-row" key={m.id}>
        <Link to={`/app/members/${m.id}`} className="row"><Avatar src={m.photo_url} name={m.name} size={48} />
          <div><b>{m.name}</b><span className="muted">{PLAN_LABEL[m.plan]} · {fmtDate(m.expiry_date)}</span></div></Link>
        <div className="due-info"><b>{inr(amount)}</b><span className={'badge ' + (d < 0 ? 'expired' : 'due')}>{d < 0 ? `${-d} day${d === -1 ? '' : 's'} overdue` : d === 0 ? 'Due today' : `Due in ${d} day${d === 1 ? '' : 's'}`}</span></div>
        <div className="row wrap">
          <button className="btn wa sm" onClick={() => openWa(m.phone, `Hi ${m.name}, your ${PLAN_LABEL[m.plan]} membership at ${gym.gym_name} ${d < 0 ? 'expired' : 'expires'} on ${fmtDate(m.expiry_date)}. Please renew to continue your workouts. Fee: ${inr(amount)}. Thank you! 💪`)}><MessageCircle size={16} /> Send WhatsApp Reminder</button>
          <button className="btn sm" onClick={() => setPaying(m)}><Wallet size={16} /> Mark Paid</button>
        </div>
      </div>
    })}
    {paying && <PayModal member={paying} onClose={() => setPaying(null)} />}
  </>
}
