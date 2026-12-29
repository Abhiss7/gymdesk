import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { Plus, Pencil, Trash2, ExternalLink, CheckCircle2, Upload, Database } from 'lucide-react'
import { errMsg, must, sb, uploadImage } from '../../lib/supabase'
import type { PlanKey, Trainer, Workout } from '../../lib/types'
import { PLAN_LABEL, SAAS_PRICE, cleanPhone, fmtDate, gymState, inr, monthKeys, validPhone, ymd } from '../../lib/utils'
import { Bars, Empty, Field, Modal, useToast } from '../../lib/ui'
import { useOwner } from './ctx'
import { clearDemo, loadDemo } from './demo'

export function Trainers() {
  const { gym, trainers, members, reload } = useOwner()
  const toast = useToast()
  const [edit, setEdit] = useState<Partial<Trainer> | null>(null)
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const phone = cleanPhone(f.phone)
    if (phone && !validPhone(phone)) return toast('Enter a valid 10-digit phone number.', 'err')
    const row = { gym_id: gym.id, name: f.name.trim(), phone, speciality: f.speciality.trim() }
    const r = edit!.id ? await sb.from('trainers').update(row).eq('id', edit!.id).select().single() : await sb.from('trainers').insert(row).select().single()
    if (r.error) return toast(errMsg(r.error), 'err')
    setEdit(null); await reload(); toast('Trainer saved')
  }
  async function remove(t: Trainer) {
    if (!confirm(`Delete trainer ${t.name}?`)) return
    const r = await sb.from('trainers').delete().eq('id', t.id).select().single()
    if (r.error) return toast(errMsg(r.error), 'err')
    await reload(); toast('Trainer deleted')
  }
  return <>
    <div className="page-head"><h1>Trainers</h1><button className="btn" onClick={() => setEdit({})}><Plus size={18} /> Add Trainer</button></div>
    {trainers.length === 0 && <Empty text="No trainers yet." />}
    <div className="cards">{trainers.map(t => {
      const mine = members.filter(m => m.trainer_id === t.id)
      return <div className="card" key={t.id}><div className="row between"><div><h3>{t.name}</h3><p className="muted">{t.speciality || 'Trainer'}{t.phone && ` · +91 ${t.phone}`}</p></div>
        <div className="row"><button className="icon-btn" aria-label="Edit" onClick={() => setEdit(t)}><Pencil size={17} /></button><button className="icon-btn" aria-label="Delete" onClick={() => remove(t)}><Trash2 size={17} /></button></div></div>
        <p><b>{mine.length}</b> member{mine.length === 1 ? '' : 's'}</p>
        <div className="chips wrap">{mine.map(m => <Link key={m.id} to={`/app/members/${m.id}`}>{m.name}</Link>)}</div></div>
    })}</div>
    {edit && <Modal title={edit.id ? 'Edit trainer' : 'Add trainer'} onClose={() => setEdit(null)}><form onSubmit={save}>
      <Field label="Name"><input name="name" required defaultValue={edit.name} /></Field>
      <Field label="Phone"><input name="phone" type="tel" defaultValue={edit.phone} /></Field>
      <Field label="Speciality"><input name="speciality" defaultValue={edit.speciality} /></Field>
      <button className="btn block">Save</button></form></Modal>}
  </>
}

export function Workouts() {
  const { gym, workouts, reload } = useOwner()
  const toast = useToast()
  const [edit, setEdit] = useState<Workout | null>(null)
  const blank = (): Workout => ({ id: '', name: '', description: '', days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(day => ({ day, focus: '', exercises: '' })) })
  async function save(e: FormEvent) {
    e.preventDefault()
    const row = { gym_id: gym.id, name: edit!.name.trim(), description: edit!.description, days: edit!.days }
    const r = edit!.id ? await sb.from('workout_plans').update(row).eq('id', edit!.id).select().single() : await sb.from('workout_plans').insert(row).select().single()
    if (r.error) return toast(errMsg(r.error), 'err')
    setEdit(null); await reload(); toast('Workout plan saved')
  }
  async function remove(w: Workout) {
    if (!confirm(`Delete the plan "${w.name}"?`)) return
    const r = await sb.from('workout_plans').delete().eq('id', w.id).select().single()
    if (r.error) return toast(errMsg(r.error), 'err')
    await reload(); toast('Plan deleted')
  }
  const day = (i: number, k: 'focus' | 'exercises', v: string) => setEdit({ ...edit!, days: edit!.days.map((d, j) => j === i ? { ...d, [k]: v } : d) })
  return <>
    <div className="page-head"><h1>Workout Plans</h1><button className="btn" onClick={() => setEdit(blank())}><Plus size={18} /> New Plan</button></div>
    {workouts.length === 0 && <Empty text="No workout plans." />}
    <div className="cards">{workouts.map(w => <div className="card" key={w.id}>
      <div className="row between"><h3>{w.name}</h3><div className="row"><button className="icon-btn" aria-label="Edit" onClick={() => setEdit(w)}><Pencil size={17} /></button><button className="icon-btn" aria-label="Delete" onClick={() => remove(w)}><Trash2 size={17} /></button></div></div>
      <p className="muted">{w.description}</p>
      {w.days.map(d => <details key={d.day}><summary><b>{d.day}</b> · {d.focus}</summary><p className="pre muted">{d.exercises}</p></details>)}</div>)}</div>
    {edit && <Modal title={edit.id ? 'Edit plan' : 'New plan'} onClose={() => setEdit(null)}><form onSubmit={save}>
      <Field label="Plan name"><input required value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} /></Field>
      <Field label="Description"><input value={edit.description} onChange={e => setEdit({ ...edit, description: e.target.value })} /></Field>
      {edit.days.map((d, i) => <fieldset key={d.day}><legend>{d.day}</legend>
        <input placeholder="Focus (e.g. Legs)" aria-label={d.day + ' focus'} value={d.focus} onChange={e => day(i, 'focus', e.target.value)} />
        <textarea rows={3} placeholder="One exercise per line" aria-label={d.day + ' exercises'} value={d.exercises} onChange={e => day(i, 'exercises', e.target.value)} /></fieldset>)}
      <button className="btn block">Save plan</button></form></Modal>}
  </>
}

export function Reports() {
  const { payments, members, gym } = useOwner()
  if (gym.plan === 'basic') return <><div className="page-head"><h1>Reports</h1></div><Empty text="Income reports are part of the Pro plan."><Link className="btn" to="/app/subscription">Upgrade to Pro</Link></Empty></>
  const months = monthKeys(12)
  const income = months.map(m => ({ label: m.label, value: payments.filter(p => ymd(p.paid_at).startsWith(m.key)).reduce((s, p) => s + Number(p.amount), 0) }))
  const joined = months.map(m => ({ label: m.label, value: members.filter(x => x.start_date.startsWith(m.key)).length }))
  const total = payments.reduce((s, p) => s + Number(p.amount), 0)
  async function exportCsv() {
    const cell = (v: unknown) => { let s = String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"` }
    const csv = [['Receipt', 'Date', 'Member', 'Phone', 'Plan', 'Mode', 'Amount'], ...payments.map(p => [p.receipt_no, fmtDate(p.paid_at), p.member_name, p.member_phone, PLAN_LABEL[p.plan], p.mode, p.amount])]
      .map(r => r.map(cell).join(',')).join('\n')
    if (Capacitor.isNativePlatform()) {
      try {
        const file = await Filesystem.writeFile({ path: 'gymdesk-payments.csv', data: '\ufeff' + csv, directory: Directory.Cache, encoding: Encoding.UTF8 })
        await Share.share({ title: 'GymDesk payments', files: [file.uri] })
      } catch { /* share sheet closed */ }
      return
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'gymdesk-payments.csv'; a.click()
  }
  return <>
    <div className="page-head"><h1>Reports</h1><button className="btn ghost" onClick={exportCsv} disabled={!payments.length}>Export CSV</button></div>
    <div className="card"><h3>Income by month</h3><div className="scroll"><Bars data={income} format={inr} /></div></div>
    <div className="grid2">
      <div className="card"><h3>Payment mode split</h3>{(['UPI', 'Cash', 'Card'] as const).map(mode => {
        const v = payments.filter(p => p.mode === mode).reduce((s, p) => s + Number(p.amount), 0)
        return <div className="meter" key={mode}><div className="row between"><span>{mode}</span><b>{inr(v)} · {total ? Math.round(v / total * 100) : 0}%</b></div><div><i style={{ width: `${total ? v / total * 100 : 0}%` }} /></div></div>
      })}</div>
      <div className="card"><h3>New members per month</h3><div className="scroll"><Bars data={joined} format={String} /></div></div>
    </div>
  </>
}

export function Subscription() {
  const { gym, reloadGym } = useOwner()
  const toast = useToast()
  const [links, setLinks] = useState({ razorpay_link_499: '', razorpay_link_999: '' })
  const [pending, setPending] = useState<{ plan: string; created_at: string } | null>(null)
  const load = async () => {
    const [s, r] = await Promise.all([sb.from('platform_settings').select('*').eq('id', 1).single(), sb.from('payment_requests').select('*').eq('status', 'pending').maybeSingle()])
    if (s.data) setLinks(s.data); setPending(r.data)
  }
  useEffect(() => { load(); reloadGym() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const { state, days } = gymState(gym)
  async function paid(plan: 'basic' | 'pro') {
    if (!confirm(`Have you completed the ${inr(SAAS_PRICE[plan])} payment?`)) return
    const r = await sb.from('payment_requests').insert({ gym_id: gym.id, plan, amount: SAAS_PRICE[plan] })
    if (r.error) return toast(errMsg(r.error), 'err')
    toast('Request sent. We will activate your plan after checking the payment.'); load()
  }
  return <>
    <div className="page-head"><h1>Subscription</h1></div>
    <div className="card"><h3>Current plan: {gym.plan === 'pro' ? 'Pro' : 'Basic'} <span className={'badge ' + (state === 'active' || state === 'trial' ? 'active' : 'expired')}>{state.toUpperCase()}</span></h3>
      <p className="muted">{state === 'trial' ? `${days} days of free trial left (ends ${fmtDate(gym.trial_ends_at)}).` : state === 'active' ? `Active till ${fmtDate(gym.plan_ends_at)} (${days} days).` : 'No running subscription.'}</p>
      {pending && <p className="banner">Payment request for {pending.plan === 'pro' ? 'Pro' : 'Basic'} sent on {fmtDate(pending.created_at)} — waiting for approval.</p>}</div>
    <div className="grid2">{(['basic', 'pro'] as const).map(plan => {
      const link = plan === 'basic' ? links.razorpay_link_499 : links.razorpay_link_999
      return <div className={'card price' + (plan === 'pro' ? ' popular' : '')} key={plan}>
        <h3>{plan === 'pro' ? 'Pro' : 'Basic'}</h3><p className="big">{inr(SAAS_PRICE[plan])}<small>/month</small></p>
        <p className="muted">{plan === 'pro' ? 'Unlimited members, trainers and reports' : 'Up to 100 members'}</p>
        {/^https:\/\//.test(link) ? <a className="btn block" href={link} target="_blank" rel="noopener noreferrer">Pay {inr(SAAS_PRICE[plan])} <ExternalLink size={16} /></a>
          : <button className="btn block" disabled>Payment link not set yet</button>}
        <button className="btn ghost block" disabled={!!pending} onClick={() => paid(plan)}><CheckCircle2 size={16} /> I have paid</button></div>
    })}</div>
  </>
}

export function Settings() {
  const ctx = useOwner()
  const { gym, reload, reloadGym } = ctx
  const toast = useToast()
  const [busy, setBusy] = useState('')
  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key)
    try { await fn(); toast(ok) } catch (e) { toast(errMsg(e), 'err') } finally { setBusy('') }
  }
  const update = async (patch: object) => { must(await sb.from('gyms').update(patch).eq('id', gym.id).select().single()); await reloadGym() }
  function details(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const phone = cleanPhone(f.phone)
    if (!validPhone(phone)) return toast('Enter a valid 10-digit phone number.', 'err')
    run('details', () => update({ gym_name: f.gym_name.trim(), owner_name: f.owner_name.trim(), city: f.city.trim(), phone }), 'Gym details saved')
  }
  function prices(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    run('prices', () => update({ plan_prices: Object.fromEntries(Object.keys(PLAN_LABEL).map(k => [k, Number(f.get(k))])) }), 'Prices saved')
  }
  return <>
    <div className="page-head"><h1>Settings</h1></div>
    <div className="grid2">
      <form className="card" onSubmit={details}><h3>Gym details</h3>
        <Field label="Gym name"><input name="gym_name" required defaultValue={gym.gym_name} /></Field>
        <Field label="Owner name"><input name="owner_name" required defaultValue={gym.owner_name} /></Field>
        <Field label="City"><input name="city" defaultValue={gym.city} /></Field>
        <Field label="Phone (+91)"><input name="phone" required defaultValue={gym.phone} /></Field>
        <button className="btn" disabled={!!busy}>Save</button></form>
      <div>
        <div className="card"><h3>Logo</h3><label className="upload">{gym.logo_url ? <img className="avatar" src={gym.logo_url} alt="Gym logo" width={72} height={72} /> : <Upload size={28} />}
          <span>{busy === 'logo' ? 'Uploading…' : 'Upload logo'}</span><input type="file" accept="image/*" disabled={!!busy}
            onChange={e => { const f = e.target.files?.[0]; if (f) run('logo', async () => update({ logo_url: await uploadImage(gym.owner_id, f) }), 'Logo updated') }} /></label></div>
        <form className="card" onSubmit={prices}><h3>Membership prices (₹)</h3><div className="grid2">{(Object.keys(PLAN_LABEL) as PlanKey[]).map(k =>
          <Field key={k} label={PLAN_LABEL[k]}><input name={k} type="number" min={0} required defaultValue={gym.plan_prices[k]} /></Field>)}</div>
          <button className="btn" disabled={!!busy}>Save prices</button></form>
      </div>
    </div>
    <div className="card"><h3><Database size={18} /> Demo data</h3><p className="muted">15 sample members, 2 trainers, payments and check-ins, to show how the app looks. Demo phone numbers are made up: do not send messages to them.</p>
      <div className="row wrap"><button className="btn" disabled={!!busy} onClick={() => run('demo', async () => { try { await loadDemo(ctx) } finally { await reload() } }, 'Demo data loaded')}>{busy === 'demo' ? 'Loading…' : 'Load Demo Data'}</button>
        <button className="btn ghost danger" disabled={!!busy} onClick={() => confirm('Delete all demo records?') && run('clear', async () => { await clearDemo(gym.id); await reload() }, 'Demo data cleared')}>Clear Demo Data</button></div></div>
  </>
}
