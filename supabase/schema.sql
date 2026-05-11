-- BaiYad database schema
-- Run this in the Supabase SQL editor

-- ============================================================
-- TABLES
-- ============================================================

create table public.groups (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  created_by   uuid not null references auth.users(id) on delete cascade,
  invite_code  text not null unique,
  created_at   timestamptz not null default now()
);

create table public.group_members (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null references public.groups(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url   text,
  joined_at    timestamptz not null default now(),
  unique (group_id, user_id)
);

create table public.expenses (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null references public.groups(id) on delete cascade,
  title        text not null,
  total_amount numeric(10,2) not null check (total_amount > 0),
  paid_by      uuid not null references auth.users(id),
  created_at   timestamptz not null default now()
);

create table public.expense_shares (
  id          uuid primary key default gen_random_uuid(),
  expense_id  uuid not null references public.expenses(id) on delete cascade,
  group_id    uuid not null references public.groups(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  amount      numeric(10,2) not null check (amount > 0),
  status      text not null default 'unpaid' check (status in ('unpaid', 'paid')),
  paid_at     timestamptz,
  unique (expense_id, user_id)
);

-- ============================================================
-- INDEXES
-- ============================================================

create index on public.group_members (group_id, user_id);
create index on public.expense_shares (group_id, user_id);
create index on public.expense_shares (expense_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

alter table public.groups         enable row level security;
alter table public.group_members  enable row level security;
alter table public.expenses       enable row level security;
alter table public.expense_shares enable row level security;

-- Helper: is the current user a member of a group?
create or replace function public.is_group_member(gid uuid)
returns boolean
language sql security definer stable
as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and user_id = auth.uid()
  )
$$;

-- groups
create policy "members can view their groups"
  on public.groups for select
  using (public.is_group_member(id));

create policy "authenticated users can create groups"
  on public.groups for insert
  with check (auth.uid() = created_by);

-- group_members
create policy "members can view members of their groups"
  on public.group_members for select
  using (public.is_group_member(group_id));

create policy "authenticated users can join via invite"
  on public.group_members for insert
  with check (auth.uid() = user_id);

-- expenses
create policy "group members can view expenses"
  on public.expenses for select
  using (public.is_group_member(group_id));

create policy "group members can create expenses"
  on public.expenses for insert
  with check (public.is_group_member(group_id) and auth.uid() = paid_by);

-- expense_shares
create policy "group members can view shares"
  on public.expense_shares for select
  using (public.is_group_member(group_id));

create policy "system can insert shares"
  on public.expense_shares for insert
  with check (public.is_group_member(group_id));

-- One-way transition only: unpaid → paid, never paid → unpaid
create policy "users can mark their own share paid"
  on public.expense_shares for update
  using (auth.uid() = user_id)
  with check (status = 'paid');

-- ============================================================
-- REALTIME
-- ============================================================

-- Enable Realtime for expense_shares (run in Supabase dashboard or via CLI)
-- alter publication supabase_realtime add table public.expense_shares;
