import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { configured, errMsg, must, sb } from './lib/supabase'
import type { Gym } from './lib/types'
import { Spinner } from './lib/ui'
import Setup from './pages/Setup'
import Landing from './pages/Landing'
import { Login, Signup, GymForm } from './pages/Auth'
import Owner from './pages/owner/Owner'
import MemberApp from './pages/MemberApp'
import Admin from './pages/Admin'

type Account = { kind: 'guest' } | { kind: 'admin' } | { kind: 'owner'; gym: Gym } | { kind: 'nogym'; session: Session }

async function loadAccount(session: Session | null): Promise<Account> {
  if (!session) return { kind: 'guest' }
  if (must(await sb.rpc('is_super_admin'))) return { kind: 'admin' }
  const find = async () => (await sb.from('gyms').select('*').eq('owner_id', session.user.id).maybeSingle())
  let r = await find(); if (r.error) throw r.error
  const meta = session.user.user_metadata
  if (!r.data && meta.gym_name) {
    // first login after sign-up: create the gym from the sign-up form
    const ins = await sb.from('gyms').insert({ owner_name: meta.owner_name, gym_name: meta.gym_name, city: meta.city, phone: meta.phone, email: session.user.email, plan: meta.plan })
    if (ins.error && ins.error.code !== '23505') throw ins.error
    r = await find(); if (r.error) throw r.error
  }
  return r.data ? { kind: 'owner', gym: r.data as Gym } : { kind: 'nogym', session }
}

export default function App() {
  const [db, setDb] = useState<'checking' | 'ok' | 'setup' | 'offline'>('checking')
  const [account, setAccount] = useState<Account | null>(null)
  const [error, setError] = useState('')

  const check = useCallback(async () => {
    if (!configured) return setDb('setup')
    setDb('checking')
    const r = await sb.rpc('gymdesk_ready')
    if (!r.error) return setDb('ok')
    if (r.error.code === 'PGRST202' || r.error.code === '42883') return setDb('setup')
    setError(errMsg(r.error)); setDb('offline')
  }, [])
  useEffect(() => { check() }, [check])

  const refresh = useCallback(async () => {
    try { setError(''); setAccount(await loadAccount((await sb.auth.getSession()).data.session)) }
    catch (e) { setError(errMsg(e)) }
  }, [])
  useEffect(() => {
    if (db !== 'ok') return
    refresh()
    const { data } = sb.auth.onAuthStateChange(event => {
      // run outside the auth callback to avoid a deadlock inside supabase-js
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(refresh, 0)
    })
    return () => data.subscription.unsubscribe()
  }, [db, refresh])

  if (db === 'setup') return <Setup onRetry={check} />
  if (db === 'offline' || (error && !account)) return <div className="center col">
    <p className="error-box">{error}</p>
    <button className="btn" onClick={() => location.reload()}>Try again</button>
    <button className="btn ghost" onClick={() => sb.auth.signOut().then(() => location.reload())}>Log out</button></div>
  if (db === 'checking' || !account) return <Spinner />

  const home = account.kind === 'owner' || account.kind === 'nogym' ? '/app' : account.kind === 'admin' ? '/admin' : null
  return <Routes>
    <Route path="/" element={home ? <Navigate to={home} replace /> : <Landing />} />
    <Route path="/login" element={home ? <Navigate to={home} replace /> : <Login />} />
    <Route path="/signup" element={home ? <Navigate to={home} replace /> : <Signup />} />
    <Route path="/member" element={<MemberApp />} />
    <Route path="/app/*" element={
      account.kind === 'owner' ? <Owner gym={account.gym} reloadGym={refresh} />
        : account.kind === 'nogym' ? <GymForm session={account.session} onDone={refresh} />
          : <Navigate to={home ?? '/login'} replace />} />
    <Route path="/admin" element={account.kind === 'admin' ? <Admin /> : <Navigate to={home ?? '/login'} replace />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}
