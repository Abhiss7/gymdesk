import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { LayoutDashboard, Users, Wallet, ScanLine, UserCog, Dumbbell, BarChart3, CreditCard, Settings as Cog, LogOut, Menu } from 'lucide-react'
import { errMsg, fetchAll, must, sb } from '../../lib/supabase'
import type { Gym } from '../../lib/types'
import { gymState } from '../../lib/utils'
import { CopyCode, InstallButton, Logo, Modal, Spinner } from '../../lib/ui'
import { OwnerCtx, type Data } from './ctx'
import { TEMPLATES } from './templates'
import Dashboard from './Dashboard'
import { Members, Profile } from './Members'
import Fees from './Fees'
import CheckIn from './CheckIn'
import { Trainers, Workouts, Reports, Subscription, Settings } from './More'

const NAV = [
  ['/app', 'Dashboard', LayoutDashboard], ['/app/members', 'Members', Users], ['/app/fees', 'Fees', Wallet], ['/app/checkin', 'Check-in Desk', ScanLine],
  ['/app/trainers', 'Trainers', UserCog], ['/app/workouts', 'Workout Plans', Dumbbell], ['/app/reports', 'Reports', BarChart3],
  ['/app/subscription', 'Subscription', CreditCard], ['/app/settings', 'Settings', Cog],
] as const

export default function Owner({ gym, reloadGym }: { gym: Gym; reloadGym: () => Promise<void> }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [more, setMore] = useState(false)
  const path = useLocation().pathname
  useEffect(() => { setMore(false); window.scrollTo(0, 0) }, [path])

  const reload = useCallback(async () => {
    try {
      const q = <T,>(table: string, order: string, asc = true) => fetchAll<T>(() => sb.from(table).select('*').eq('gym_id', gym.id).order(order, { ascending: asc }).order('id'))
      const since = new Date(Date.now() - 90 * 86400000).toISOString()
      const [members, payments, trainers, workouts, attendance] = await Promise.all([
        q<Data['members'][0]>('members', 'name'), q<Data['payments'][0]>('payments', 'paid_at', false),
        q<Data['trainers'][0]>('trainers', 'name'), q<Data['workouts'][0]>('workout_plans', 'created_at'),
        fetchAll<Data['attendance'][0]>(() => sb.from('attendance').select('*').eq('gym_id', gym.id).gte('checked_in_at', since).order('checked_in_at', { ascending: false }).order('id')),
      ])
      setData({ members, payments, trainers, workouts, attendance }); setError('')
    } catch (e) { setError(errMsg(e)) }
  }, [gym.id])

  useEffect(() => {
    (async () => {
      try {
        if (!gym.templates_seeded && ['trial', 'active'].includes(gymState(gym).state)) {
          // claim the flag first so the templates are only ever created once
          const claimed = must(await sb.from('gyms').update({ templates_seeded: true }).eq('id', gym.id).eq('templates_seeded', false).select('id'))
          if (claimed.length) must(await sb.from('workout_plans').insert(TEMPLATES.map(t => ({ ...t, gym_id: gym.id }))))
        }
      } catch (e) { setError(errMsg(e)) }
      await reload()
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gym.id])

  if (!data) return error ? <div className="center col"><p className="error-box">{error}</p><button className="btn" onClick={reload}>Try again</button></div> : <Spinner />
  const { state, days } = gymState(gym)
  const link = ([to, label, I]: (typeof NAV)[number]) => <NavLink key={to} to={to} end={to === '/app'}><I size={20} /><span>{label}</span></NavLink>

  return <OwnerCtx.Provider value={{ ...data, gym, reload, reloadGym }}>
    <div className="shell">
      <aside className="side"><div><Logo name={gym.gym_name} src={gym.logo_url} /><CopyCode className="code-copy" label="Code" code={gym.gym_code} /></div><nav>{NAV.map(link)}</nav>
        <InstallButton /><button className="btn ghost sm" onClick={() => sb.auth.signOut()}><LogOut size={16} /> Log out</button></aside>
      <main>
        {(state === 'expired' || state === 'suspended') && <div className="banner red">
          {state === 'suspended' ? 'Your account is suspended. Contact GymDesk support.' : <>Your subscription has ended. You can view data but cannot change it. <Link to="/app/subscription">Renew now</Link></>}</div>}
        {state === 'trial' && days <= 5 && <div className="banner">Free trial ends in {days} day{days === 1 ? '' : 's'}. <Link to="/app/subscription">Subscribe</Link></div>}
        {error && <div className="banner red">{error}</div>}
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="members" element={<Members />} />
          <Route path="members/:id" element={<Profile />} />
          <Route path="fees" element={<Fees />} />
          <Route path="checkin" element={<CheckIn />} />
          <Route path="trainers" element={<Trainers />} />
          <Route path="workouts" element={<Workouts />} />
          <Route path="reports" element={<Reports />} />
          <Route path="subscription" element={<Subscription />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </main>
      <nav className="bottom">{NAV.slice(0, 4).map(link)}<button onClick={() => setMore(true)}><Menu size={20} /><span>More</span></button></nav>
      {more && <Modal title="More" onClose={() => setMore(false)}><div className="more-nav">{NAV.slice(4).map(link)}
        <InstallButton /><button className="btn ghost" onClick={() => sb.auth.signOut()}><LogOut size={16} /> Log out</button></div></Modal>}
    </div>
  </OwnerCtx.Provider>
}
