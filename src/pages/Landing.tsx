import { Link } from 'react-router-dom'
import { Users, MessageCircle, ScanLine, BarChart3, Smartphone, UserCog, Check, ArrowRight } from 'lucide-react'
import { InstallButton, Logo, Bars, Counter } from '../lib/ui'
import { inr } from '../lib/utils'

const FEATURES = [
  [Users, 'Member Management', 'Photos, plans, expiry dates and payment history in one place.'],
  [MessageCircle, 'WhatsApp Fee Reminders', 'One tap opens WhatsApp with a ready, polite reminder.'],
  [ScanLine, 'Check-in Desk', 'Full-screen kiosk: members type their number and walk in.'],
  [BarChart3, 'Income Reports', 'Monthly income, Cash / UPI / Card split and new joiners.'],
  [Smartphone, 'Member App', 'Days left, attendance, receipts and today’s workout.'],
  [UserCog, 'Trainers & Workouts', 'Assign trainers and ready 6-day workout plans.'],
] as const
// Replace these with real customer quotes before you launch.
const QUOTES = [
  ['Fee follow-up used to take my whole evening. Now it is one tap per member.', 'Gym owner, Pune'],
  ['The check-in screen shows expired plans immediately. No more awkward register checks.', 'Gym owner, Indore'],
  ['I finally know how much I earned each month without opening a notebook.', 'Gym owner, Nagpur'],
]
const FAQ = [
  ['Do I need a computer?', 'No. GymDesk works fully on an Android phone and can be installed on your home screen.'],
  ['Are WhatsApp messages sent automatically?', 'You tap “Send Reminder” and WhatsApp opens with the message ready. You press send.'],
  ['How do my members log in?', 'With your 6-character Gym Code and their phone number. No password needed.'],
  ['What happens after the free trial?', 'Pay for Basic or Pro to keep adding and updating records. Your data stays safe.'],
  ['Can I cancel?', 'Yes. Plans are monthly, with no lock-in.'],
]

export default function Landing() {
  return <div className="landing">
    <nav className="top"><Logo /><div className="links">{[['features', 'Features'], ['how', 'How It Works'], ['pricing', 'Pricing'], ['faq', 'FAQ']].map(([id, t]) => <button key={id} onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })}>{t}</button>)}<Link to="/login">Login</Link></div>
      <Link className="btn sm" to="/signup">Start Free Trial</Link></nav>
    <section className="hero">
      <span className="eyebrow">Built for Indian gyms · From ₹499/month · No extra hardware</span>
      <h1>Run Your Gym <br />on Autopilot</h1>
      <p>Members, WhatsApp fee reminders, receipts and a self check-in desk — all in one app that works on your phone or reception tablet.</p>
      <div className="row wrap">
        <Link className="btn lg" to="/signup">Start 14-Day Free Trial <ArrowRight size={18} /></Link>
        <Link className="btn ghost lg" to="/login">Login</Link>
        <Link className="btn ghost lg plain" to="/login?tab=member">Member Portal <ArrowRight size={16} /></Link>
        <InstallButton />
      </div>
      <div className="mock card" aria-hidden>
        <div className="row between mock-head"><Logo name="Sample Gym, Pune" /><span className="mono muted">Gym Code: ABC123</span></div>
        <div className="stats">
          {([['Active Members', 128], ['Fees Due Today', 6], ['Expired', 11], ['This Month', 184500]] as const).map(([l, v], i) =>
            <div className="stat" key={l}><span>{l}</span><b className={'mono ' + ['', 'amber', 'red', 'lime'][i]}><Counter value={v} format={i === 3 ? inr : String} /></b></div>)}
        </div>
        <div className="grid2 wide-left"><div><h3>6-Month Collection Trend</h3><Bars format={inr} data={['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((label, i) => ({ label, value: [92, 108, 121, 140, 158, 184][i] * 1000 }))} /></div>
          <div><h3>Expiring Next 7 Days</h3>{[['Rohan', 'Today', 1000], ['Meera', 'Tomorrow', 2700], ['Arjun', 'In 2 days', 1000], ['Nisha', 'In 3 days', 5000]].map(([n, w, v]) => <div className="list-row" key={n}><div><b>{n}</b><span className="amber">{w}</span></div><span className="mono">{inr(Number(v))}</span></div>)}</div></div>
        <p className="muted center-text">Sample dashboard preview</p>
      </div>
    </section>
    <section id="features"><h2>Everything your front desk needs</h2>
      <div className="grid3">{FEATURES.map(([I, t, d], i) => <div className="card feature" key={t}><div className="row between"><span className="mono muted">0{i + 1}</span><I size={24} /></div><h3>{t}</h3><p className="muted">{d}</p></div>)}</div></section>
    <section id="how"><h2>How it works</h2>
      <div className="grid3">{[['Sign up', 'Create your gym in one minute and get your Gym Code.'], ['Add members', 'Add photo, plan and fee. Expiry is calculated for you.'], ['Get paid on time', 'See who is due and send reminders on WhatsApp.']]
        .map(([t, d], i) => <div className="card feature" key={t}><span className="step">{i + 1}</span><h3>{t}</h3><p className="muted">{d}</p></div>)}</div></section>
    <section id="pricing"><h2>Simple pricing</h2>
      <div className="grid2 pricing">
        {([['basic', 'Basic', 499, ['Up to 100 members', 'Fee reminders & receipts', 'Check-in desk', 'Member app']],
          ['pro', 'Pro', 999, ['Unlimited members', 'Trainers & workout plans', 'Income reports', 'Everything in Basic']]] as const).map(([key, name, price, items]) =>
          <div className={'card price' + (key === 'pro' ? ' popular' : '')} key={key}>
            {key === 'pro' && <span className="pill lime">Most Popular</span>}
            <h3>{name}</h3><p className="big">₹{price}<small>/month</small></p>
            <ul>{items.map(x => <li key={x}><Check size={16} /> {x}</li>)}</ul>
            <Link className={'btn block' + (key === 'pro' ? '' : ' ghost')} to={`/signup?plan=${key}`}>Start free trial</Link>
          </div>)}
      </div></section>
    <section><h2>What gym owners can expect</h2>
      <div className="grid3">{QUOTES.map(([q, who]) => <figure className="card" key={who}><p>“{q}”</p><figcaption className="muted">{who} · sample testimonial</figcaption></figure>)}</div></section>
    <section id="faq"><h2>FAQ</h2>{FAQ.map(([q, a]) => <details className="card faq" key={q}><summary>{q}</summary><p className="muted">{a}</p></details>)}</section>
    <footer><Logo /><p className="muted">© {new Date().getFullYear()} GymDesk · Made in India</p></footer>
  </div>
}
