-- =====================================================================
-- GymDesk database setup. Supabase > SQL Editor > paste > Run.
-- Safe to run again.
--
-- SUPER ADMIN: first create admin@gymdesk.in in
-- Authentication > Users > Add user (tick "Auto confirm"), THEN run this.
-- (Did it in the other order? Just run this file once more.)
-- =====================================================================

-- ---------- tables ----------
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.gyms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  owner_name text not null,
  gym_name text not null,
  city text not null default '',
  phone text not null,
  email text not null default '',
  plan text not null default 'pro' check (plan in ('basic','pro')),
  status text not null default 'trial' check (status in ('trial','active','expired','suspended')),
  trial_ends_at timestamptz not null default now() + interval '14 days',
  plan_ends_at timestamptz,
  gym_code text not null unique,
  logo_url text,
  plan_prices jsonb not null default '{"1m":1000,"3m":2700,"6m":5000,"12m":9000}',
  receipt_seq integer not null default 0,
  templates_seeded boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.trainers (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  name text not null,
  phone text not null default '',
  speciality text not null default '',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (gym_id, id)
);

create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  name text not null,
  description text not null default '',
  days jsonb not null default '[]',
  created_at timestamptz not null default now(),
  unique (gym_id, id)
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  name text not null,
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  gender text not null default 'Male',
  age integer check (age between 5 and 100),
  plan text not null default '1m' check (plan in ('1m','3m','6m','12m')),
  fee numeric(10,2) not null default 0 check (fee >= 0),
  start_date date not null,
  expiry_date date not null,
  trainer_id uuid,
  workout_plan_id uuid,
  photo_url text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (gym_id, id),
  unique (gym_id, phone),
  -- a member can only point at a trainer / plan of the same gym
  foreign key (gym_id, trainer_id) references public.trainers(gym_id, id) on delete set null (trainer_id),
  foreign key (gym_id, workout_plan_id) references public.workout_plans(gym_id, id) on delete set null (workout_plan_id)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid,
  member_name text not null,
  member_phone text not null,
  receipt_no text not null,
  plan text not null,
  amount numeric(10,2) not null check (amount >= 0),
  mode text not null check (mode in ('Cash','UPI','Card')),
  paid_at timestamptz not null default now(),
  valid_till date not null,
  is_demo boolean not null default false,
  unique (gym_id, receipt_no),
  -- deleting a member keeps the income history
  foreign key (gym_id, member_id) references public.members(gym_id, id) on delete set null (member_id)
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null,
  checked_in_at timestamptz not null default now(),
  is_demo boolean not null default false,
  foreign key (gym_id, member_id) references public.members(gym_id, id) on delete cascade
);

create table if not exists public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  plan text not null check (plan in ('basic','pro')),
  amount numeric(10,2) not null,
  status text not null default 'pending' check (status in ('pending','approved')),
  created_at timestamptz not null default now()
);
create unique index if not exists payment_requests_one_pending
  on public.payment_requests (gym_id) where status = 'pending';

create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  razorpay_link_499 text not null default '',
  razorpay_link_999 text not null default ''
);
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.portal_failures (
  gym_code text not null,
  at timestamptz not null default now()
);

create index if not exists members_gym_expiry on public.members (gym_id, expiry_date);
create index if not exists payments_gym_paid on public.payments (gym_id, paid_at);
create index if not exists attendance_gym_time on public.attendance (gym_id, checked_in_at);
create index if not exists portal_failures_code on public.portal_failures (gym_code, at);

-- register the super admin if the user already exists
insert into public.platform_admins (user_id)
  select id from auth.users where lower(email) = 'admin@gymdesk.in' and email_confirmed_at is not null
  on conflict do nothing;

-- ---------- helper functions ----------
create or replace function public.gymdesk_ready() returns boolean
language sql stable as $$ select true $$;

create or replace function public.today_ist() returns date
language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins where user_id = auth.uid())
$$;

create or replace function public.my_gym_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from gyms where owner_id = auth.uid()
$$;

-- true while the trial or paid subscription is running
create or replace function public.gym_has_access(p_gym uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from gyms where id = p_gym and (
      (status = 'trial' and trial_ends_at > now()) or
      (status = 'active' and plan_ends_at > now())
    )
  )
$$;

-- ---------- triggers ----------
-- Owners must not be able to give themselves a free subscription.
create or replace function public.guard_gym() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
begin
  if tg_op = 'INSERT' then
    loop
      code := '';
      for i in 1..6 loop
        code := code || substr(chars, 1 + floor(random() * length(chars))::int, 1);
      end loop;
      exit when not exists (select 1 from gyms where gym_code = code);
    end loop;
    new.gym_code := code;
    new.status := 'trial';
    new.trial_ends_at := now() + interval '14 days';
    new.plan_ends_at := null;
    new.receipt_seq := 0;
    new.created_at := now();
  elsif current_user in ('authenticated','anon') and not is_super_admin() then
    -- direct API update by an owner: billing columns are read-only
    new.owner_id := old.owner_id;
    new.gym_code := old.gym_code;
    new.status := old.status;
    new.plan := old.plan;
    new.trial_ends_at := old.trial_ends_at;
    new.plan_ends_at := old.plan_ends_at;
    new.receipt_seq := old.receipt_seq;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
-- not security definer, so current_user shows who is really writing
alter function public.guard_gym() security invoker;
drop trigger if exists gyms_guard on public.gyms;
create trigger gyms_guard before insert or update on public.gyms
  for each row execute function public.guard_gym();

create or replace function public.check_member_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_plan text;
begin
  select plan into v_plan from gyms where id = new.gym_id for update;
  if v_plan = 'basic' and (select count(*) from members where gym_id = new.gym_id) >= 100 then
    raise exception 'Basic plan allows up to 100 members. Upgrade to Pro for unlimited members.';
  end if;
  return new;
end $$;
drop trigger if exists members_limit on public.members;
create trigger members_limit before insert on public.members
  for each row execute function public.check_member_limit();

-- ---------- row level security ----------
alter table public.platform_admins enable row level security;
alter table public.portal_failures enable row level security;
alter table public.gyms enable row level security;
alter table public.trainers enable row level security;
alter table public.workout_plans enable row level security;
alter table public.members enable row level security;
alter table public.payments enable row level security;
alter table public.attendance enable row level security;
alter table public.payment_requests enable row level security;
alter table public.platform_settings enable row level security;

drop policy if exists gyms_select on public.gyms;
create policy gyms_select on public.gyms for select to authenticated
  using (owner_id = auth.uid() or is_super_admin());
drop policy if exists gyms_insert on public.gyms;
create policy gyms_insert on public.gyms for insert to authenticated
  with check (owner_id = auth.uid() and not is_super_admin());
drop policy if exists gyms_update on public.gyms;
create policy gyms_update on public.gyms for update to authenticated
  using (owner_id = auth.uid() or is_super_admin())
  with check (owner_id = auth.uid() or is_super_admin());

-- gym data: owner always reads; writes need a running trial / plan
do $$
declare t text;
begin
  foreach t in array array['trainers','workout_plans','members','payments','attendance'] loop
    execute format('drop policy if exists %I on public.%I', t||'_select', t);
    execute format('create policy %I on public.%I for select to authenticated
      using (gym_id = public.my_gym_id() or public.is_super_admin())', t||'_select', t);
    execute format('drop policy if exists %I on public.%I', t||'_insert', t);
    execute format('create policy %I on public.%I for insert to authenticated
      with check ((gym_id = public.my_gym_id() and public.gym_has_access(gym_id)) or public.is_super_admin())', t||'_insert', t);
    execute format('drop policy if exists %I on public.%I', t||'_update', t);
    execute format('create policy %I on public.%I for update to authenticated
      using ((gym_id = public.my_gym_id() and public.gym_has_access(gym_id)) or public.is_super_admin())
      with check ((gym_id = public.my_gym_id() and public.gym_has_access(gym_id)) or public.is_super_admin())', t||'_update', t);
    execute format('drop policy if exists %I on public.%I', t||'_delete', t);
    execute format('create policy %I on public.%I for delete to authenticated
      using ((gym_id = public.my_gym_id() and public.gym_has_access(gym_id)) or public.is_super_admin())', t||'_delete', t);
  end loop;
end $$;

drop policy if exists requests_select on public.payment_requests;
create policy requests_select on public.payment_requests for select to authenticated
  using (gym_id = my_gym_id() or is_super_admin());
drop policy if exists requests_insert on public.payment_requests;
create policy requests_insert on public.payment_requests for insert to authenticated
  with check (gym_id = my_gym_id() and status = 'pending'
    and amount = case plan when 'basic' then 499 else 999 end);
drop policy if exists requests_admin on public.payment_requests;
create policy requests_admin on public.payment_requests for update to authenticated
  using (is_super_admin()) with check (is_super_admin());

drop policy if exists settings_select on public.platform_settings;
create policy settings_select on public.platform_settings for select to authenticated using (true);
drop policy if exists settings_update on public.platform_settings;
create policy settings_update on public.platform_settings for update to authenticated
  using (is_super_admin()) with check (is_super_admin());

-- ---------- RPC: payment + renewal in one transaction ----------
create or replace function public.record_payment(
  p_member uuid, p_plan text, p_amount numeric, p_mode text, p_extend boolean default true,
  p_paid_at timestamptz default null
) returns public.payments
language plpgsql security definer set search_path = public as $$
declare
  m members; v_seq int; v_expiry date; v_months int; r payments;
begin
  select * into m from members where id = p_member and gym_id = my_gym_id() for update;
  if not found then raise exception 'Member not found'; end if;
  if not gym_has_access(m.gym_id) then raise exception 'Your GymDesk subscription has ended. Please renew to continue.'; end if;
  v_months := case p_plan when '1m' then 1 when '3m' then 3 when '6m' then 6 when '12m' then 12 end;
  if v_months is null then raise exception 'Invalid plan'; end if;
  v_expiry := m.expiry_date;
  if p_extend then
    -- early renewal adds on top of remaining days; late renewal starts today
    v_expiry := (greatest(m.expiry_date, today_ist()) + make_interval(months => v_months))::date;
    update members set plan = p_plan, fee = p_amount, expiry_date = v_expiry where id = m.id;
  end if;
  update gyms set receipt_seq = receipt_seq + 1 where id = m.gym_id returning receipt_seq into v_seq;
  insert into payments (gym_id, member_id, member_name, member_phone, receipt_no, plan, amount, mode, paid_at, valid_till, is_demo)
  values (m.gym_id, m.id, m.name, m.phone, 'GD-' || lpad(v_seq::text, 5, '0'), p_plan, p_amount, p_mode,
          coalesce(p_paid_at, now()), v_expiry, m.is_demo)
  returning * into r;
  return r;
end $$;

-- ---------- RPC: check-in desk ----------
create or replace function public.check_in(p_phone text) returns json
language plpgsql security definer set search_path = public as $$
declare m members; v_gym uuid := my_gym_id(); v_active boolean;
begin
  if v_gym is null or not gym_has_access(v_gym) then raise exception 'Your GymDesk subscription has ended. Please renew to continue.'; end if;
  select * into m from members where gym_id = v_gym and phone = p_phone for update;
  if not found then return json_build_object('found', false); end if;
  v_active := m.expiry_date >= today_ist();
  if v_active and not exists (select 1 from attendance where member_id = m.id and checked_in_at > now() - interval '3 hours') then
    insert into attendance (gym_id, member_id, is_demo) values (v_gym, m.id, m.is_demo);
  end if;
  return json_build_object('found', true, 'active', v_active, 'name', m.name, 'photo_url', m.photo_url,
    'days_left', m.expiry_date - today_ist(), 'plan', m.plan, 'expiry_date', m.expiry_date);
end $$;

-- ---------- RPC: member login (gym code + phone, no account) ----------
create or replace function public.member_portal(p_gym_code text, p_phone text) returns json
language plpgsql security definer set search_path = public as $$
declare g gyms; m members; v_code text := upper(trim(p_gym_code));
begin
  -- slow down guessing of phone numbers
  delete from portal_failures where at < now() - interval '15 minutes';
  if (select count(*) from portal_failures where gym_code = v_code) >= 50 then
    raise exception 'Too many wrong attempts. Please try again in 15 minutes.';
  end if;
  select * into g from gyms where gym_code = v_code;
  if found then select * into m from members where gym_id = g.id and phone = p_phone; end if;
  if m.id is null then
    insert into portal_failures (gym_code) values (v_code);
    return null;
  end if;
  return json_build_object(
    'gym', json_build_object('name', g.gym_name, 'phone', g.phone, 'logo_url', g.logo_url, 'plan_prices', g.plan_prices),
    'member', json_build_object('name', m.name, 'phone', m.phone, 'photo_url', m.photo_url, 'plan', m.plan,
       'start_date', m.start_date, 'expiry_date', m.expiry_date, 'days_left', m.expiry_date - today_ist()),
    'payments', coalesce((select json_agg(json_build_object('receipt_no', p.receipt_no, 'plan', p.plan, 'amount', p.amount,
       'mode', p.mode, 'paid_at', p.paid_at, 'valid_till', p.valid_till) order by p.paid_at desc)
       from payments p where p.member_id = m.id), '[]'::json),
    'attendance', coalesce((select json_agg(a.checked_in_at order by a.checked_in_at)
       from attendance a where a.member_id = m.id
       and (a.checked_in_at at time zone 'Asia/Kolkata') >= date_trunc('month', now() at time zone 'Asia/Kolkata')), '[]'::json),
    'trainer', (select json_build_object('name', t.name, 'phone', t.phone, 'speciality', t.speciality) from trainers t where t.id = m.trainer_id),
    'workout', (select json_build_object('name', w.name, 'days', w.days) from workout_plans w where w.id = m.workout_plan_id)
  );
end $$;

-- ---------- RPC: super admin ----------
create or replace function public.admin_activate(p_gym uuid, p_plan text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  update gyms set status = 'active', plan = coalesce(p_plan, plan),
    plan_ends_at = greatest(coalesce(plan_ends_at, now()), now()) + interval '30 days'
  where id = p_gym;
end $$;

create or replace function public.admin_extend_trial(p_gym uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  update gyms set status = 'trial', trial_ends_at = greatest(trial_ends_at, now()) + interval '7 days'
  where id = p_gym;
end $$;

create or replace function public.admin_approve(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r payment_requests;
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  update payment_requests set status = 'approved' where id = p_request and status = 'pending' returning * into r;
  if not found then raise exception 'Request already handled'; end if;
  perform admin_activate(r.gym_id, r.plan);
end $$;

create or replace function public.admin_member_counts() returns table (gym_id uuid, members bigint)
language sql stable security definer set search_path = public as $$
  select m.gym_id, count(*) from members m where is_super_admin() group by m.gym_id
$$;

-- ---------- grants ----------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.gyms, public.trainers, public.workout_plans, public.members,
  public.payments, public.attendance, public.payment_requests, public.platform_settings to authenticated;
revoke all on public.platform_admins, public.portal_failures from anon, authenticated;
revoke all on public.gyms, public.trainers, public.workout_plans, public.members,
  public.payments, public.attendance, public.payment_requests, public.platform_settings from anon;

revoke execute on function public.record_payment(uuid,text,numeric,text,boolean,timestamptz),
  public.check_in(text), public.admin_activate(uuid,text), public.admin_extend_trial(uuid),
  public.admin_approve(uuid), public.admin_member_counts() from public, anon;
grant execute on function public.record_payment(uuid,text,numeric,text,boolean,timestamptz),
  public.check_in(text), public.admin_activate(uuid,text), public.admin_extend_trial(uuid),
  public.admin_approve(uuid), public.admin_member_counts() to authenticated;
grant execute on function public.gymdesk_ready(), public.member_portal(text,text) to anon, authenticated;

-- ---------- storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gym-media', 'gym-media', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- anyone can view (public bucket); each gym writes only inside its own folder
drop policy if exists gym_media_read on storage.objects;
create policy gym_media_read on storage.objects for select to authenticated
  using (bucket_id = 'gym-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists gym_media_insert on storage.objects;
create policy gym_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'gym-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists gym_media_delete on storage.objects;
create policy gym_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'gym-media' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';
