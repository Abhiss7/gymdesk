// Security + flow tests against a LOCAL Supabase (npx supabase start).
import { createClient } from '@supabase/supabase-js'
import { execSync } from 'node:child_process'
const st = JSON.parse(execSync('npx supabase status -o json 2>/dev/null').toString())
const mk = () => createClient(st.API_URL, st.ANON_KEY, { auth: { persistSession: false } })
const sql = () => execSync('docker exec -i $(docker ps -qf name=supabase_db) psql -q -v ON_ERROR_STOP=1 -U postgres < supabase-setup.sql', { stdio: 'pipe' })
let fail = 0
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ }
const svc = createClient(st.API_URL, st.SERVICE_ROLE_KEY, { auth: { persistSession: false } })
await svc.auth.admin.createUser({ email: 'admin@gymdesk.in', password: 'Admin@12345', email_confirm: true })
sql(); sql(); ok(true, 'SQL runs twice without errors')
const tag = Date.now()
async function owner(n) {
  const c = mk(); const { data, error } = await c.auth.signUp({ email: `o${n}${tag}@t.in`, password: 'secret123' })
  if (error) throw error
  const r = await c.from('gyms').insert({ owner_name: 'O' + n, gym_name: 'Gym' + n, phone: '9876500000', plan: 'basic', status: 'active', plan_ends_at: '2099-01-01' }).select().single()
  if (r.error) throw r.error
  return { c, gym: r.data }
}
const a = await owner(1), b = await owner(2)
ok(a.gym.status === 'trial' && !a.gym.plan_ends_at && a.gym.gym_code.length === 6, 'new gym forced to trial, code generated')
let r = await a.c.from('gyms').update({ status: 'active', plan_ends_at: '2099-01-01', city: 'Pune' }).eq('id', a.gym.id).select().single()
ok(r.data.status === 'trial' && !r.data.plan_ends_at && r.data.city === 'Pune', 'owner cannot give himself a subscription')
r = await a.c.from('members').insert({ gym_id: a.gym.id, name: 'Ravi', phone: '9000000001', start_date: '2026-01-01', expiry_date: '2026-02-01' }).select().single()
ok(!r.error, 'add member ' + (r.error?.message ?? '')); const m = r.data
ok((await b.c.from('members').select()).data.length === 0, 'gym B cannot read gym A members')
ok(!!(await b.c.from('members').insert({ gym_id: a.gym.id, name: 'x', phone: '9000000002', start_date: '2026-01-01', expiry_date: '2026-02-01' })).error, 'gym B cannot write into gym A')
ok(!!(await b.c.rpc('record_payment', { p_member: m.id, p_plan: '1m', p_amount: 1, p_mode: 'Cash' })).error, 'gym B cannot renew gym A member')
ok((await a.c.rpc('check_in', { p_phone: '9000000001' })).data.active === false, 'expired member rejected at check-in')
r = await a.c.rpc('record_payment', { p_member: m.id, p_plan: '3m', p_amount: 2700, p_mode: 'UPI' })
ok(r.data?.receipt_no === 'GD-00001', 'payment + receipt ' + (r.error?.message ?? r.data.valid_till))
ok((await a.c.rpc('check_in', { p_phone: '9000000001' })).data.active === true, 'renewed member can check in')
const anon = mk()
r = await anon.rpc('member_portal', { p_gym_code: a.gym.gym_code.toLowerCase(), p_phone: '9000000001' })
ok(r.data?.member.name === 'Ravi' && r.data.payments.length === 1 && r.data.attendance.length === 1, 'member portal works ' + (r.error?.message ?? ''))
ok((await anon.rpc('member_portal', { p_gym_code: a.gym.gym_code, p_phone: '9999999999' })).data === null, 'wrong phone gets nothing')
ok(!!(await anon.from('members').select()).error, 'anonymous cannot read tables')
ok(!!(await anon.rpc('admin_activate', { p_gym: a.gym.id })).error && !!(await a.c.rpc('admin_activate', { p_gym: a.gym.id })).error, 'only admin can activate')
ok((await a.c.from('platform_settings').update({ razorpay_link_499: 'https://evil' }).eq('id', 1).select()).data?.length === 0, 'owner cannot change Razorpay links')
r = await a.c.from('payment_requests').insert({ gym_id: a.gym.id, plan: 'pro', amount: 999 }).select().single()
ok(!r.error, 'payment request ' + (r.error?.message ?? ''))
const ad = mk(); await ad.auth.signInWithPassword({ email: 'admin@gymdesk.in', password: 'Admin@12345' })
ok((await ad.rpc('is_super_admin')).data === true, 'admin recognised')
ok(!(await ad.rpc('admin_approve', { p_request: r.data.id })).error, 'admin approves')
const g = (await a.c.from('gyms').select().eq('id', a.gym.id).single()).data
ok(g.status === 'active' && g.plan === 'pro', 'gym activated on pro')
const path = a.gym.owner_id + '/x.png', png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })
ok(!(await a.c.storage.from('gym-media').upload(path, png)).error, 'upload own folder')
ok(!!(await b.c.storage.from('gym-media').upload(a.gym.owner_id + '/y.png', png)).error, 'cannot upload into another gym folder')
ok(!(await a.c.from('members').delete().eq('id', m.id)).error && (await a.c.from('payments').select()).data.length === 1, 'deleting a member keeps income history')
// Basic limit, lapsed subscription, portal lockout (gym B is on Basic)
const row = i => ({ gym_id: b.gym.id, name: 'M' + i, phone: String(8000000000 + i), start_date: '2026-01-01', expiry_date: '2030-01-01' })
r = await b.c.from('members').insert(Array.from({ length: 100 }, (_, i) => row(i)))
ok(!r.error, 'Basic plan accepts 100 members ' + (r.error?.message ?? ''))
ok(/100 members/.test((await b.c.from('members').insert(row(100))).error?.message), 'member 101 refused on Basic')
for (const [label, patch] of [['expired trial', { trial_ends_at: '2020-01-01' }], ['suspended', { status: 'suspended' }]]) {
  await ad.from('gyms').update(patch).eq('id', b.gym.id)
  const upd = await b.c.from('members').update({ name: 'hack' }).eq('phone', '8000000001').select()
  ok(upd.data?.length === 0 && !!(await b.c.rpc('check_in', { p_phone: '8000000001' })).error
    && (await b.c.from('members').select('id')).data.length === 100, label + ' gym: read only, data still visible')
}
await ad.rpc('admin_extend_trial', { p_gym: b.gym.id })
ok((await b.c.rpc('check_in', { p_phone: '8000000001' })).data?.active === true, 'Extend Trial restores access')
for (let i = 0; i < 50; i++) await anon.rpc('member_portal', { p_gym_code: b.gym.gym_code, p_phone: '7' + i })
ok(/Too many/.test((await anon.rpc('member_portal', { p_gym_code: b.gym.gym_code, p_phone: '71' })).error?.message), 'member login locks after 50 wrong tries')
console.log(fail ? `${fail} FAILED` : 'ALL PASSED'); process.exit(fail ? 1 : 0)
