import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Plus, Search, Pencil, Trash2, Wallet, ArrowLeft, Camera, Receipt as ReceiptIcon } from 'lucide-react'
import { errMsg, must, sb, uploadImage } from '../../lib/supabase'
import type { Member, Payment, PlanKey } from '../../lib/types'
import { PLAN_LABEL, PLAN_MONTHS, addMonths, cleanPhone, fmtDate, fmtTime, inr, statusOf, statusText, validPhone, ymd } from '../../lib/utils'
import { Avatar, Empty, Field, Modal, useToast } from '../../lib/ui'
import { useOwner } from './ctx'
import { PayModal, Receipt } from './PayModal'

export const Badge = ({ m }: { m: Member }) => <span className={'badge ' + statusOf(m)}>{statusText(m)}</span>

function MemberForm({ member, onClose }: { member?: Member; onClose: () => void }) {
  const { gym, trainers, workouts, reload } = useOwner()
  const toast = useToast()
  const [plan, setPlan] = useState<PlanKey>(member?.plan ?? '1m')
  const [start, setStart] = useState(member?.start_date ?? ymd())
  const [paid, setPaid] = useState(!member)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  // editing keeps the current expiry unless the plan or start date changes
  const changed = !member || plan !== member.plan || start !== member.start_date
  const expiry = changed ? addMonths(start || ymd(), PLAN_MONTHS[plan]) : member.expiry_date

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const phone = cleanPhone(f.phone)
    if (!validPhone(phone)) return toast('Enter a valid 10-digit Indian mobile number.', 'err')
    setBusy(true)
    try {
      const photo_url = file ? await uploadImage(gym.owner_id, file) : member?.photo_url ?? null
      const row = { gym_id: gym.id, name: f.name.trim(), phone, gender: f.gender, age: f.age ? Number(f.age) : null, plan, fee: Number(f.fee),
        start_date: start, expiry_date: expiry, trainer_id: f.trainer_id || null, workout_plan_id: f.workout_plan_id || null, photo_url }
      if (member) must(await sb.from('members').update(row).eq('id', member.id).select().single())
      else {
        const created = must(await sb.from('members').insert(row).select().single())
        if (paid) {
          const r = await sb.rpc('record_payment', { p_member: created.id, p_plan: plan, p_amount: row.fee, p_mode: f.mode, p_extend: false })
          if (r.error) toast('Member added, but payment was not saved: ' + errMsg(r.error), 'err')
        }
      }
      await reload(); toast(member ? 'Member updated' : 'Member added'); onClose()
    } catch (err) { toast(errMsg(err), 'err'); setBusy(false) }
  }
  return <Modal title={member ? 'Edit member' : 'Add New Member'} onClose={onClose}>
    <form onSubmit={submit}>
      <label className="upload">{file ? <Avatar src={URL.createObjectURL(file)} name="?" size={72} /> : member?.photo_url ? <Avatar src={member.photo_url} name={member.name} size={72} /> : <Camera size={28} />}
        <span>{file ? file.name : 'Add photo'}</span><input type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
      <Field label="Name"><input name="name" required defaultValue={member?.name} /></Field>
      <Field label="Phone (+91)"><input name="phone" type="tel" inputMode="numeric" required defaultValue={member?.phone} /></Field>
      <div className="grid2">
        <Field label="Gender"><select name="gender" defaultValue={member?.gender ?? 'Male'}><option>Male</option><option>Female</option><option>Other</option></select></Field>
        <Field label="Age"><input name="age" type="number" min={5} max={100} defaultValue={member?.age ?? ''} /></Field>
        <Field label="Plan"><select value={plan} onChange={e => setPlan(e.target.value as PlanKey)}>{(Object.keys(PLAN_LABEL) as PlanKey[]).map(k => <option key={k} value={k}>{PLAN_LABEL[k]} — {inr(gym.plan_prices[k])}</option>)}</select></Field>
        <Field label="Fee (₹)"><input name="fee" type="number" min={0} required key={plan} defaultValue={member && plan === member.plan ? member.fee : gym.plan_prices[plan]} /></Field>
        <Field label="Start date"><input type="date" required value={start} onChange={e => setStart(e.target.value)} /></Field>
        <Field label="Expiry (auto)"><input readOnly value={fmtDate(expiry)} /></Field>
        <Field label="Trainer"><select name="trainer_id" defaultValue={member?.trainer_id ?? ''}><option value="">None</option>{trainers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
        <Field label="Workout plan"><select name="workout_plan_id" defaultValue={member?.workout_plan_id ?? ''}><option value="">None</option>{workouts.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
      </div>
      {!member && <>
        <div className="row between paid-now"><b>Fee paid now?</b><div className="tabs"><button type="button" aria-pressed={paid} className={paid ? 'on' : ''} onClick={() => setPaid(true)}>Yes</button><button type="button" aria-pressed={!paid} className={paid ? '' : 'on'} onClick={() => setPaid(false)}>No (Due)</button></div></div>
        {paid && <Field label="Payment mode"><select name="mode" defaultValue="UPI"><option>UPI</option><option>Cash</option><option>Card</option></select></Field>}
      </>}
      <button className="btn block" disabled={busy}>{busy ? 'Saving…' : 'Save member'}</button>
    </form>
  </Modal>
}

function DeleteMember({ m, onClose, onDone }: { m: Member; onClose: () => void; onDone: () => void }) {
  const { reload } = useOwner(); const toast = useToast()
  async function remove() {
    const { error } = await sb.from('members').delete().eq('id', m.id).select().single()
    if (error) return toast(errMsg(error), 'err')
    onDone(); await reload(); toast('Member deleted')
  }
  return <Modal title="Delete member?" onClose={onClose}>
    <p>{m.name} and their attendance will be removed. Payment records are kept for your income reports.</p>
    <div className="row"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn danger" onClick={remove}>Delete</button></div></Modal>
}

const FILTERS = [['all', 'All'], ['active', 'Active'], ['due', 'Due Soon'], ['expired', 'Expired']] as const
export function Members() {
  const { members } = useOwner()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<string>('all')
  const [modal, setModal] = useState<{ kind: 'edit' | 'delete'; m: Member } | null>(null)
  const list = members.filter(m => (filter === 'all' || statusOf(m) === filter) && (m.name.toLowerCase().includes(q.toLowerCase()) || m.phone.includes(q)))
  return <>
    <div className="page-head"><h1>Members <span className="muted">({members.length})</span></h1>
      <button className="btn" onClick={() => setParams({ add: '1' })}><Plus size={18} /> Add Member</button></div>
    <div className="search"><Search size={18} /><input placeholder="Search name or phone" value={q} onChange={e => setQ(e.target.value)} /></div>
    <div className="chips">{FILTERS.map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}</div>
    {list.length === 0 ? <Empty text={members.length ? 'No member matches.' : 'No members yet. Add your first member.'} /> :
      <div className="card member-list">
        <div className="member-row head"><span>Member</span><span>Phone</span><span>Plan & fee</span><span>Expiry</span><span>Status</span><span /></div>
        {list.map(m => <div className="member-row" key={m.id}>
          <Link className="row who" to={`/app/members/${m.id}`}><Avatar src={m.photo_url} name={m.name} size={38} /><div><b>{m.name}</b><span className="muted">{m.gender}{m.age ? ` · ${m.age} yrs` : ''}</span></div></Link>
          <span className="mono">+91 {m.phone}</span><span>{PLAN_LABEL[m.plan]} · <span className="muted mono">{inr(m.fee)}</span></span><span className="mono">{fmtDate(m.expiry_date)}</span><span><Badge m={m} /></span>
          <span className="acts"><button className="icon-btn" aria-label={`Edit ${m.name}`} onClick={() => setModal({ kind: 'edit', m })}><Pencil size={16} /></button><button className="icon-btn" aria-label={`Delete ${m.name}`} onClick={() => setModal({ kind: 'delete', m })}><Trash2 size={16} /></button></span></div>)}</div>}
    {modal?.kind === 'edit' && <MemberForm member={modal.m} onClose={() => setModal(null)} />}
    {modal?.kind === 'delete' && <DeleteMember m={modal.m} onClose={() => setModal(null)} onDone={() => setModal(null)} />}
    {params.get('add') && <MemberForm onClose={() => setParams({})} />}
  </>
}

export function Profile() {
  const { id } = useParams()
  const { members, payments, attendance, trainers, workouts } = useOwner()
  const nav = useNavigate()
  const [modal, setModal] = useState<'edit' | 'pay' | 'delete' | null>(null)
  const [receipt, setReceipt] = useState<Payment | null>(null)
  const m = members.find(x => x.id === id)
  if (!m) return <Empty text="Member not found."><Link className="btn" to="/app/members">Back to members</Link></Empty>
  const mine = payments.filter(p => p.member_id === m.id)
  const visits = attendance.filter(a => a.member_id === m.id)
  return <>
    <Link to="/app/members" className="back"><ArrowLeft size={16} /> Members</Link>
    <div className="card profile"><Avatar src={m.photo_url} name={m.name} size={88} />
      <div><h1>{m.name}</h1><p className="muted">+91 {m.phone} · {m.gender}{m.age ? ` · ${m.age} yrs` : ''}</p><Badge m={m} /></div>
      <div className="row wrap"><button className="btn" onClick={() => setModal('pay')}><Wallet size={16} /> Mark Paid</button>
        <button className="btn ghost" onClick={() => setModal('edit')}><Pencil size={16} /> Edit</button>
        <button className="btn ghost danger" onClick={() => setModal('delete')}><Trash2 size={16} /> Delete</button></div></div>
    <div className="card details">{([['Plan', PLAN_LABEL[m.plan]], ['Fee', inr(m.fee)], ['Start', fmtDate(m.start_date)], ['Expiry', fmtDate(m.expiry_date)],
      ['Trainer', trainers.find(t => t.id === m.trainer_id)?.name ?? '—'], ['Workout', workouts.find(w => w.id === m.workout_plan_id)?.name ?? '—']]).map(([k, v]) => <div key={k}><span className="muted">{k}</span><b>{v}</b></div>)}</div>
    <div className="grid2">
      <div className="card"><h3>Payment history</h3>{mine.length === 0 && <p className="muted">No payments yet.</p>}
        {mine.map(p => <button className="list-row" key={p.id} onClick={() => setReceipt(p)}><ReceiptIcon size={18} /><div><b>{inr(p.amount)} · {p.mode}</b><span className="muted">{p.receipt_no} · {PLAN_LABEL[p.plan]}</span></div><span className="muted">{fmtDate(p.paid_at)}</span></button>)}</div>
      <div className="card"><h3>Attendance (last 90 days: {visits.length})</h3>{visits.length === 0 && <p className="muted">No check-ins yet.</p>}
        {visits.slice(0, 15).map(a => <div className="list-row" key={a.id}><div><b>{fmtDate(a.checked_in_at)}</b></div><span className="muted">{fmtTime(a.checked_in_at)}</span></div>)}</div>
    </div>
    {modal === 'edit' && <MemberForm member={m} onClose={() => setModal(null)} />}
    {modal === 'pay' && <PayModal member={m} onClose={() => setModal(null)} />}
    {modal === 'delete' && <DeleteMember m={m} onClose={() => setModal(null)} onDone={() => nav('/app/members')} />}
    {receipt && <Receipt p={receipt} onClose={() => setReceipt(null)} />}
  </>
}
