import { Copy, Database, RefreshCw } from 'lucide-react'
import sql from '../../supabase-setup.sql?raw'
import { configured } from '../lib/supabase'
import { Logo, useToast } from '../lib/ui'

export default function Setup({ onRetry }: { onRetry: () => void }) {
  const toast = useToast()
  return <div className="narrow wide">
    <Logo />
    <div className="card">
      <h2><Database size={22} /> Connect your database</h2>
      {!configured && <p className="error-box">First put your Supabase Project URL and anon key in <code>src/config.ts</code> (or <code>.env.local</code>), then rebuild.</p>}
      <ol className="steps-list">
        <li>Open Supabase → Authentication → Users → add <b>admin@gymdesk.in</b> (tick Auto confirm).</li>
        <li>Open Supabase → SQL Editor, paste the SQL below and click <b>Run</b>.</li>
        <li>Come back here and press “I’ve run it”.</li>
      </ol>
      <div className="row wrap">
        <button className="btn" onClick={() => navigator.clipboard.writeText(sql).then(() => toast('SQL copied'), () => toast('Copy failed, select the text manually', 'err'))}><Copy size={16} /> Copy SQL</button>
        <button className="btn ghost" onClick={onRetry} disabled={!configured}><RefreshCw size={16} /> I’ve run it — Check again</button>
      </div>
      <pre className="code">{sql}</pre>
    </div>
  </div>
}
