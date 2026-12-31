import { Capacitor } from '@capacitor/core'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Day } from './types'
import { Dumbbell, Copy, X, CheckCircle2, AlertTriangle, Inbox, Download } from 'lucide-react'

type ToastFn = (msg: string, kind?: 'ok' | 'err') => void
const Ctx = createContext<ToastFn>(() => {})
export const useToast = () => useContext(Ctx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, set] = useState<{ id: number; msg: string; kind: string }[]>([])
  const push = useCallback<ToastFn>((msg, kind = 'ok') => {
    const id = Date.now() + Math.random()
    set(l => [...l, { id, msg, kind }]); setTimeout(() => set(l => l.filter(t => t.id !== id)), kind === 'err' ? 6000 : 3000)
  }, [])
  return <Ctx.Provider value={push}>{children}
    <div className="toasts">{list.map(t => <div key={t.id} className={'toast ' + t.kind} role="status">
      {t.kind === 'ok' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}{t.msg}</div>)}</div>
  </Ctx.Provider>
}
export const Logo = ({ name = 'GymDesk', src }: { name?: string; src?: string | null }) =>
  <span className="logo">{src ? <img src={src} alt="" /> : <span className="logo-mark"><Dumbbell size={18} /></span>}<b>{name}</b></span>
export function CopyCode({ code, label, className }: { code: string; label: string; className: string }) {
  const toast = useToast()
  return <button className={className} onClick={() => navigator.clipboard.writeText(code).then(() => toast('Gym Code copied'))}>{label}: {code} <Copy size={12} /></button>
}
export const Spinner = () => <div className="center"><div className="spinner" aria-label="Loading" /></div>
export const Empty = ({ text, children }: { text: string; children?: ReactNode }) =>
  <div className="empty"><Inbox size={34} /><p>{text}</p>{children}</div>
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return <div className="overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <div className="modal" role="dialog" aria-label={title}>
      <header><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button></header>
      {children}
    </div></div>
}
export const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="field"><span>{label}</span>{children}</label>
export function Counter({ value, format = (n: number) => String(n) }: { value: number; format?: (n: number) => string }) {
  const [v, set] = useState(0)
  useEffect(() => {
    let raf = 0; const t0 = performance.now()
    const step = (t: number) => { const p = Math.min(1, (t - t0) / 800); set(Math.round(value * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(step) }
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf)
  }, [value])
  return <>{format(v)}</>
}
export const WeekPlan = ({ days, today }: { days: Day[]; today?: string }) => <div className="week">{days.map(d =>
  <div className={d.day === today ? 'on' : ''} key={d.day}><b className="mono lime">{d.day.slice(0, 3)}:</b> {d.focus}<p className="muted">{d.exercises.replaceAll('\n', ', ')}</p></div>)}</div>
export function Bars({ data, format }: { data: { label: string; value: number }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...data.map(d => d.value))
  return <div className="bars">{data.map((d, i) => <div className="bar-col" key={i} title={`${d.label}: ${format(d.value)}`}>
    <small>{d.value >= 1e5 ? `₹${(d.value / 1e5).toFixed(2)}L` : format(d.value)}</small>
    <div className="bar-track"><div className="bar" style={{ height: `${(d.value / max) * 100}%`, animationDelay: `${i * 60}ms` }} /></div>
    <span>{d.label}</span></div>)}</div>
}
export const Avatar = ({ src, name, size = 42 }: { src?: string | null; name: string; size?: number }) =>
  src ? <img className="avatar" src={src} alt="" style={{ width: size, height: size }} />
    : <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4 }}>{name.trim()[0]?.toUpperCase()}</span>

interface BIP extends Event { prompt: () => Promise<void> }
let deferred: BIP | null = null
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e as BIP })
export function InstallButton({ className = 'btn ghost sm' }: { className?: string }) {
  const toast = useToast()
  if (window.matchMedia('(display-mode: standalone)').matches || Capacitor.isNativePlatform()) return null
  return <button className={className} onClick={async () => {
    if (deferred) { await deferred.prompt(); deferred = null }
    else toast('Open your browser menu and tap "Add to Home screen" / "Install app".')
  }}><Download size={16} /> Install App</button>
}
