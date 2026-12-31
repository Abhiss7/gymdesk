import { useState, type FormEvent } from 'react'
import { Capacitor } from '@capacitor/core'
import { MessageCircle, Printer } from 'lucide-react'
import { errMsg, sb } from '../../lib/supabase'
import type { Member, Payment, PlanKey } from '../../lib/types'
import { PLAN_LABEL, PLAN_MONTHS, addMonths, fmtDate, inr, openWa, ymd } from '../../lib/utils'
import { Field, Logo, Modal, useToast } from '../../lib/ui'
import { useOwner } from './ctx'

export function Receipt({ p, onClose }: { p: Payment; onClose: () => void }) {
  const { gym } = useOwner()
  const rows = [['Receipt No.', p.receipt_no], ['Date', fmtDate(p.paid_at)], ['Member', p.member_name], ['Phone', '+91 ' + p.member_phone], ['Plan', PLAN_LABEL[p.plan]], ['Payment mode', p.mode], ['Valid till', fmtDate(p.valid_till)]]
  return <Modal title="Payment receipt" onClose={onClose}>
    <div className="receipt print-area">
      <Logo name={gym.gym_name} src={gym.logo_url} />
      <p>{gym.city} · +91 {gym.phone}</p>
      <table><tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}<tr className="total"><td>Amount paid</td><td>{inr(p.amount)}</td></tr></tbody></table>
      <p>Thank you! 💪</p>
      <small>Gym Code: {gym.gym_code} · Generated via GymDesk</small>
    </div>
    <div className="row wrap">
      {!Capacitor.isNativePlatform() && <button className="btn ghost" onClick={() => window.print()}><Printer size={16} /> Print / Download</button>}
      <button className="btn" onClick={() => openWa(p.member_phone, `*${gym.gym_name}* — Payment Receipt\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\nAmount paid: ${inr(p.amount)}\nThank you! 💪`)}><MessageCircle size={16} /> Send on WhatsApp</button>
    </div>
  </Modal>
}

export function PayModal({ member, onClose }: { member: Member; onClose: () => void }) {
  const { gym, reload } = useOwner()
  const toast = useToast()
  const [plan, setPlan] = useState<PlanKey>(member.plan)
  const [amount, setAmount] = useState(String(gym.plan_prices[member.plan]))
  const [mode, setMode] = useState('UPI')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<Payment | null>(null)
  // same rule as record_payment(): early renewal adds on top, late renewal starts today
  const today = ymd(), validTill = addMonths(member.expiry_date > today ? member.expiry_date : today, PLAN_MONTHS[plan])
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true)
    const { data, error } = await sb.rpc('record_payment', { p_member: member.id, p_plan: plan, p_amount: Number(amount), p_mode: mode })
    if (error) { setBusy(false); return toast(errMsg(error), 'err') }
    toast('Payment saved'); setDone(data as Payment); reload()
  }
  if (done) return <Receipt p={done} onClose={onClose} />
  return <Modal title={`Record renewal payment — ${member.name}`} onClose={onClose}>
    <form onSubmit={submit}>
      <Field label="Plan"><select value={plan} onChange={e => { const k = e.target.value as PlanKey; setPlan(k); setAmount(String(gym.plan_prices[k])) }}>
        {(Object.keys(PLAN_LABEL) as PlanKey[]).map(k => <option key={k} value={k}>{PLAN_LABEL[k]} — {inr(gym.plan_prices[k])}</option>)}</select></Field>
      <Field label="Amount received (₹)"><input type="number" min={0} required value={amount} onChange={e => setAmount(e.target.value)} /></Field>
      <Field label="Payment mode"><div className="tabs">{['UPI', 'Cash', 'Card'].map(x => <button type="button" key={x} className={mode === x ? 'on' : ''} onClick={() => setMode(x)}>{x}</button>)}</div></Field>
      <p className="row between"><span className="muted">New valid till</span><b className="mono lime">{fmtDate(validTill)}</b></p>
      <button className="btn block" disabled={busy}>{busy ? 'Saving…' : 'Confirm Payment & Generate Receipt'}</button>
    </form>
  </Modal>
}
