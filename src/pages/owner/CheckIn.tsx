import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Delete, X, CheckCircle2, XCircle, Maximize } from 'lucide-react'
import { errMsg, sb } from '../../lib/supabase'
import type { PlanKey } from '../../lib/types'
import { inr } from '../../lib/utils'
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
    setNum(n => k === 'del' ? n.slice(0, -1) : (n + k).slice(0, 10))
  }, [res, busy])
  useEffect(() => { if (num.length === 10 && !busy) submit(num) }, [num]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del') }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [press])
  useEffect(() => () => clearTimeout(timer.current), [])

  return <div className="kiosk">
    <header><Logo name={gym.gym_name} src={gym.logo_url} />
      <div className="row"><button className="icon-btn" aria-label="Full screen" onClick={() => document.documentElement.requestFullscreen?.()}><Maximize size={20} /></button>
        <button className="icon-btn" aria-label="Exit check-in" onClick={() => { document.fullscreenElement && document.exitFullscreen(); nav('/app') }}><X size={24} /></button></div></header>
    {!res ? <div className="pad">
      <h1>Check in</h1><p className="muted">Type your 10-digit phone number</p>
      <div className="display">{num || <span className="muted">__________</span>}</div>
      <div className="keys">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k, i) => k === ''
        ? <span key={i} /> : <button key={i} onClick={() => press(k)} aria-label={k === 'del' ? 'Delete' : k}>{k === 'del' ? <Delete /> : k}</button>)}</div>
    </div> : <div className={'result ' + (res.found && res.active ? 'green' : 'red')}>
      {res.error ? <><XCircle size={90} /><h1>{res.error}</h1></>
        : !res.found ? <><XCircle size={90} /><h1>Number not found</h1><p>Please ask at the desk.</p></>
          : res.active ? <><Avatar src={res.photo_url} name={res.name!} size={150} /><CheckCircle2 size={56} /><h1>Welcome {res.name}!</h1><p>{res.days_left} days left</p></>
            : <><Avatar src={res.photo_url} name={res.name!} size={150} /><h1>Plan Expired</h1><p>{res.name}, please pay {inr(gym.plan_prices[res.plan!])} at the desk.</p></>}
    </div>}
  </div>
}
