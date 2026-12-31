import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Delete, CheckCircle2, XCircle, Maximize } from 'lucide-react'
import { errMsg, sb } from '../../lib/supabase'
import type { PlanKey } from '../../lib/types'
import { PLAN_LABEL, inr } from '../../lib/utils'
import { Avatar, Logo } from '../../lib/ui'
import { useOwner } from './ctx'

type Result = { found: boolean; active?: boolean; name?: string; photo_url?: string; days_left?: number; plan?: PlanKey; error?: string }

export default function CheckIn() {
  const { gym, reload } = useOwner()
  const nav = useNavigate()
  const [num, setNum] = useState('')
  const [res, setRes] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const timer = useRef<number>(0)

  const submit = useCallback(async (phone: string) => {
    setBusy(true)
    const { data, error } = await sb.rpc('check_in', { p_phone: phone })
    setBusy(false); setNum('')
    setRes(error ? { found: false, error: errMsg(error) } : data)
    if (!error) reload()
    timer.current = window.setTimeout(() => setRes(null), 4000)
  }, [reload])
  const press = useCallback((k: string) => {
    if (res || busy) return
    setNum(n => k === 'clear' ? '' : k === 'del' ? n.slice(0, -1) : (n + k).slice(0, 10))
  }, [res, busy])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del')
      else if (e.key === 'Enter' && num.length === 10 && !busy) { e.preventDefault(); submit(num) } }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [press, num, busy, submit])
  useEffect(() => () => clearTimeout(timer.current), [])

  return <div className="kiosk">
    <header><button className="btn ghost sm" onClick={() => { document.fullscreenElement && document.exitFullscreen(); nav('/app') }}><ArrowLeft size={16} /> Exit Kiosk</button>
      <div className="row"><Logo name={gym.gym_name} src={gym.logo_url} /><button className="icon-btn" aria-label="Full screen" onClick={() => document.documentElement.requestFullscreen?.()}><Maximize size={20} /></button></div></header>
    {!res ? <div className="pad">
      <span className="eyebrow">Self check-in desk</span><h1>Enter Your Mobile Number</h1>
      <div className="display mono"><span className="muted">+91</span> {num}</div>
      <div className="keys">{['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'del'].map(k => <button key={k} className={k === 'clear' ? 'clear' : ''} onClick={() => press(k)} aria-label={k === 'del' ? 'Delete' : k}>{k === 'del' ? <Delete /> : k}</button>)}</div>
      <button className="btn lg checkin-btn" disabled={num.length !== 10 || busy} onClick={() => submit(num)}>{busy ? 'Checking…' : 'Check In'}</button>
      <p className="muted">Tap numbers or type on keyboard</p>
    </div> : <div className={'result ' + (res.found && res.active ? 'green' : 'red')} onClick={() => { clearTimeout(timer.current); setRes(null) }}>
      {res.error ? <><XCircle size={90} /><h1>{res.error}</h1></>
        : !res.found ? <><XCircle size={90} /><h1>Number not found</h1><p>Please ask at the desk.</p></>
          : res.active ? <><Avatar src={res.photo_url} name={res.name!} size={150} /><span className="row"><CheckCircle2 size={22} /> Checked in</span><h1>Welcome {res.name}!</h1><p className="lime">{res.days_left} days left</p><small>{PLAN_LABEL[res.plan!]}</small></>
            : <><Avatar src={res.photo_url} name={res.name!} size={150} /><h1>Plan Expired</h1><p>{res.name}, please pay {inr(gym.plan_prices[res.plan!])} at the desk.</p></>}
      <small>Tap anywhere to reset. Resets by itself in 4 seconds.</small>
    </div>}
  </div>
}
