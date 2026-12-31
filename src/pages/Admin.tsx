import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { LogOut, RefreshCw, Search, Building2, BadgeCheck, Hourglass, Ban, IndianRupee } from 'lucide-react'
import { errMsg, fetchAll, must, sb } from '../lib/supabase'
import type { Gym } from '../lib/types'
import { SAAS_PRICE, fmtDate, gymState, inr, monthKeys, ymd } from '../lib/utils'
import { Bars, Counter, Empty, Field, InstallButton, Logo, Spinner, useToast } from '../lib/ui'

interface Req { id: string; gym_id: string; plan: 'basic' | 'pro'; amount: number; status: string; created_at: string }
interface State { gyms: Gym[]; requests: Req[]; counts: Map<string, number>; links: { razorpay_link_499: string; razorpay_link_999: string } }

export default function Admin() {
  const toast = useToast()
  const [s, setS] = useState<State | null>(null)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    try {
      const [gyms, requests, counts, links] = await Promise.all([
        fetchAll<Gym>(() => sb.from('gyms').select('*').order('created_at', { ascending: false }).order('id')),
        fetchAll<Req>(() => sb.from('payment_requests').select('*').order('created_at', { ascending: false }).order('id')),
        sb.rpc('admin_member_counts'), sb.from('platform_settings').select('*').eq('id', 1).single()])
      setS({ gyms, requests, counts: new Map((must(counts) as { gym_id: string; members: number }[]).map(c => [c.gym_id, c.members])), links: must(links) })
    } catch (e) { toast(errMsg(e), 'err') }
  }, [toast])
  useEffect(() => { load() }, [load])
  if (!s) return <Spinner />

  const call = async (fn: string, args: object, ok: string) => {
    setBusy(true)
    const r = await sb.rpc(fn, args)
    if (r.error) toast(errMsg(r.error), 'err'); else { toast(ok); await load() }
    setBusy(false)
  }
  const active = s.gyms.filter(g => gymState(g).state === 'active')
  const stats = [
    ['Total Gyms', s.gyms.length, Building2, String], ['Active Subscriptions', active.length, BadgeCheck, String],
    ['Trial Gyms', s.gyms.filter(g => gymState(g).state === 'trial').length, Hourglass, String],
    ['Expired / Suspended', s.gyms.filter(g => ['expired', 'suspended'].includes(gymState(g).state)).length, Ban, String],
    ['Monthly SaaS Income (MRR)', active.reduce((a, g) => a + SAAS_PRICE[g.plan], 0), IndianRupee, inr],
  ] as const
  const chart = monthKeys(6).map(m => ({ label: m.label, value: s.requests.filter(r => r.status === 'approved' && ymd(r.created_at).startsWith(m.key)).reduce((a, r) => a + Number(r.amount), 0) }))
  const list = s.gyms.filter(g => `${g.gym_name} ${g.owner_name} ${g.city} ${g.gym_code} ${g.phone}`.toLowerCase().includes(q.toLowerCase()))
  const pending = s.requests.filter(r => r.status === 'pending')
  async function saveLinks(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    if (Object.values(f).some(v => v && !v.startsWith('https://'))) return toast('Links must start with https://', 'err')
    const r = await sb.from('platform_settings').update(f).eq('id', 1).select().single()
    if (r.error) return toast(errMsg(r.error), 'err')
    toast('Payment links saved'); load()
  }
  return <div className="admin">
    <div className="row between"><Logo name="GymDesk Super Admin" /><div className="row"><InstallButton /><button className="btn ghost sm" aria-label="Refresh" onClick={load}><RefreshCw size={16} /></button><button className="btn ghost sm" onClick={() => sb.auth.signOut()}><LogOut size={16} /> Sign Out</button></div></div>
    <div className="stats five">{stats.map(([l, v, I, f]) => <div className="card stat" key={l}><I size={20} /><span>{l}</span><b><Counter value={v} format={f} /></b></div>)}</div>
    <div className="grid2 wide-left">
      <div className="card"><div className="row between wrap"><h3>SaaS Income Overview</h3><span className="mono lime">Current MRR: {inr(stats[4][1])}</span></div>
        <p className="muted">{active.filter(g => g.plan === 'basic').length} Basic (₹499) · {active.filter(g => g.plan === 'pro').length} Pro (₹999) active gyms. Bars show approved payments.</p><Bars data={chart} format={inr} /></div>
    <form className="card" onSubmit={saveLinks}><h3>Razorpay payment links</h3>
      <Field label="₹499 link"><input name="razorpay_link_499" type="url" defaultValue={s.links.razorpay_link_499} placeholder="https://rzp.io/..." /></Field>
      <Field label="₹999 link"><input name="razorpay_link_999" type="url" defaultValue={s.links.razorpay_link_999} placeholder="https://rzp.io/..." /></Field>
      <button className="btn">Save links</button></form>
    </div>
    <div className="card"><h3>Payment Requests ({pending.length} pending)</h3>
      {pending.length === 0 && <p className="muted">No pending requests.</p>}
      {pending.map(r => { const g = s.gyms.find(x => x.id === r.gym_id); return <div className="list-row" key={r.id}>
        <div><b>{g?.gym_name} <span className="mono muted">({g?.gym_code})</span></b><span className="muted">{g?.owner_name} · {g?.city} · {r.plan.toUpperCase()} · {inr(r.amount)} · {fmtDate(r.created_at)} · +91 {g?.phone}</span></div>
        <button className="btn sm" disabled={busy} onClick={() => confirm(`Did you receive ${inr(r.amount)} in Razorpay?`) && call('admin_approve', { p_request: r.id }, 'Plan activated for 30 days')}>Approve (Activate 30d)</button></div> })}</div>
    <div className="card"><h3>All Registered Gyms</h3>
      <div className="search"><Search size={18} /><input placeholder="Search gym, owner, city, code" value={q} onChange={e => setQ(e.target.value)} /></div>
      {list.length === 0 ? <Empty text="No gyms found." /> : <div className="scroll"><table className="table">
        <thead><tr>{['Gym', 'Owner', 'City', 'Plan', 'Status', 'Members', 'Joined', 'Actions'].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{list.map(g => { const st = gymState(g).state; return <tr key={g.id}>
          <td><b>{g.gym_name}</b><br /><span className="muted">{g.gym_code}</span></td><td>{g.owner_name}<br /><span className="muted">{g.phone}</span></td><td>{g.city}</td><td>{g.plan}</td>
          <td><span className={'badge ' + (st === 'active' ? 'active' : st === 'trial' ? 'due' : 'expired')}>{st}</span></td><td>{s.counts.get(g.id) ?? 0}</td><td>{fmtDate(g.created_at)}</td>
          <td><div className="row">
            <button className="btn sm" disabled={busy} onClick={() => call('admin_activate', { p_gym: g.id }, 'Activated for 30 days')}>Activate 30d</button>
            <button className="btn ghost sm" disabled={busy} onClick={() => call('admin_extend_trial', { p_gym: g.id }, 'Trial extended by 7 days')}>+7d Trial</button>
            <button className="btn ghost sm danger" disabled={busy || st === 'suspended'} onClick={async () => {
              if (!confirm(`Suspend ${g.gym_name}?`)) return
              const r = await sb.from('gyms').update({ status: 'suspended' }).eq('id', g.id).select().single()
              if (r.error) toast(errMsg(r.error), 'err'); else { toast('Gym suspended'); load() }
            }}>Suspend</button></div></td></tr> })}</tbody></table></div>}</div>
  </div>
}
