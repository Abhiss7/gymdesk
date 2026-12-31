import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { errMsg, sb } from '../lib/supabase'
import { cleanPhone, validPhone } from '../lib/utils'
import { Field, Logo, useToast } from '../lib/ui'
import { SUPER_ADMIN_EMAIL } from '../config'

export function Login() {
  const [params] = useSearchParams()
  const [tab, setTab] = useState<'owner' | 'member'>(params.get('tab') === 'member' ? 'member' : 'owner')
  const [busy, setBusy] = useState(false)
  const toast = useToast(); const nav = useNavigate()

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    setBusy(true)
    try {
      if (tab === 'owner') {
        const { error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password })
        if (error) throw error
      } else {
        const code = f.code.trim().toUpperCase(), phone = cleanPhone(f.phone)
        const { data, error } = await sb.rpc('member_portal', { p_gym_code: code, p_phone: phone })
        if (error) throw error
        if (!data) throw new Error('No member found. Check the Gym Code and phone number.')
        localStorage.setItem('gd_member', JSON.stringify({ code, phone }))
        nav('/member')
      }
    } catch (err) { toast(errMsg(err), 'err') } finally { setBusy(false) }
  }
  return <div className="narrow">
    <AuthHead on="login" />
    <form className="card" onSubmit={submit} key={tab}>
      <div className="tabs">
        <button type="button" className={tab === 'owner' ? 'on' : ''} onClick={() => setTab('owner')}>Gym Owner</button>
        <button type="button" className={tab === 'member' ? 'on' : ''} onClick={() => setTab('member')}>Member</button>
      </div>
      {tab === 'owner' ? <>
        <Field label="Email"><input name="email" type="email" required autoComplete="email" /></Field>
        <Field label="Password"><input name="password" type="password" required autoComplete="current-password" /></Field>
      </> : <>
        <p className="muted form-note">No password needed. Enter the 6-character Gym Code from your gym and your registered phone number.</p>
        <Field label="Gym Code"><input name="code" required maxLength={6} style={{ textTransform: 'uppercase' }} placeholder="ABC123" /></Field>
        <Field label="Registered mobile number (+91)"><input name="phone" type="tel" inputMode="numeric" required placeholder="98765 43210" /></Field>
      </>}
      <button className="btn block" disabled={busy}>{busy ? 'Please wait…' : tab === 'owner' ? 'Login' : 'Open Member Pass'}</button>
      <p className="muted center-text">New gym? <Link to="/signup">Start your free trial</Link></p>
    </form>
  </div>
}

const AuthHead = ({ on }: { on: 'login' | 'signup' }) => <>
  <div className="row between auth-head"><Link className="muted row" to="/"><ArrowLeft size={16} /> Back to Home</Link><Logo /></div>
  <div className="tabs"><Link className={on === 'login' ? 'on' : ''} to="/login">Login</Link><Link className={on === 'signup' ? 'on' : ''} to="/signup">Start Free Trial</Link></div>
</>

function GymFields({ plan }: { plan: string }) {
  return <>
    <Field label="Owner name"><input name="owner_name" required /></Field>
    <Field label="Gym name"><input name="gym_name" required /></Field>
    <div className="grid2">
      <Field label="City"><input name="city" required /></Field>
      <Field label="Phone (+91)"><input name="phone" type="tel" inputMode="numeric" required /></Field>
    </div>
    <Field label="Plan"><select name="plan" defaultValue={plan}>
      <option value="basic">Basic — ₹499/month (up to 100 members)</option>
      <option value="pro">Pro — ₹999/month (unlimited)</option>
    </select></Field>
  </>
}
function readGym(form: HTMLFormElement) {
  const f = Object.fromEntries(new FormData(form)) as Record<string, string>
  const phone = cleanPhone(f.phone)
  if (!validPhone(phone)) throw new Error('Enter a valid 10-digit Indian mobile number.')
  return { f, profile: { owner_name: f.owner_name.trim(), gym_name: f.gym_name.trim(), city: f.city.trim(), phone, plan: f.plan } }
}

export function Signup() {
  const [params] = useSearchParams()
  const [busy, setBusy] = useState(false); const toast = useToast()
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget
    setBusy(true)
    try {
      const { f, profile } = readGym(form)
      if (f.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL) throw new Error('This email is reserved.')
      const { data, error } = await sb.auth.signUp({ email: f.email.trim(), password: f.password, options: { data: profile } })
      if (error) throw error
      if (!data.session) throw new Error('Turn OFF "Confirm email" in Supabase → Authentication → Providers → Email.')
      toast('Welcome to GymDesk! Your 14-day trial has started.')
    } catch (err) { toast(errMsg(err), 'err') } finally { setBusy(false) }
  }
  return <div className="narrow">
    <AuthHead on="signup" />
    <form className="card" onSubmit={submit}>
      <h2>Create Your Gym Desk</h2><p className="muted form-note">14-day free trial · Instant access</p>
      <GymFields plan={params.get('plan') === 'basic' ? 'basic' : 'pro'} />
      <Field label="Email"><input name="email" type="email" required autoComplete="email" /></Field>
      <Field label="Password (min 6 characters)"><input name="password" type="password" minLength={6} required autoComplete="new-password" /></Field>
      <button className="btn block" disabled={busy}>{busy ? 'Creating…' : 'Create my gym'}</button>
      <p className="muted center-text">Already registered? <Link to="/login">Login</Link></p>
    </form>
  </div>
}

export function GymForm({ session, onDone }: { session: Session; onDone: () => void }) {
  const [busy, setBusy] = useState(false); const toast = useToast()
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget
    setBusy(true)
    try {
      const { error } = await sb.from('gyms').insert({ ...readGym(form).profile, email: session.user.email })
      if (error) throw error
      onDone()
    } catch (err) { toast(errMsg(err), 'err') } finally { setBusy(false) }
  }
  return <div className="narrow"><Logo />
    <form className="card" onSubmit={submit}><h2>Set up your gym</h2><GymFields plan="pro" />
      <button className="btn block" disabled={busy}>Continue</button>
      <button type="button" className="btn ghost block" onClick={() => sb.auth.signOut()}>Log out</button></form>
  </div>
}
