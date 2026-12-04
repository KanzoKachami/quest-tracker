-- Этап 3: фокус-карточка, летопись, разбор Trello, профиль ресурсов
-- Supabase → SQL Editor → Run. Можно запускать повторно.

alter table goals add column if not exists sphere text;
alter table goals add column if not exists level text not null default 'goal'; -- dream | goal
alter table steps add column if not exists skip_count int not null default 0;
alter table quests add column if not exists done_at timestamptz;
alter table settings add column if not exists resources text;

-- Летопись: всё, что уже сделано
create table if not exists chronicle (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  sphere text,
  done_on date not null default current_date,
  source text default 'trello',
  unique (user_id, title, done_on)
);

-- Разбор старых планов (карточки Trello) по одной
create table if not exists triage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  list_name text,
  details text,
  status text not null default 'pending'
    check (status in ('pending','kept','done','dropped','later')),
  position int default 0,
  created_at timestamptz default now()
);

alter table chronicle enable row level security;
alter table triage enable row level security;
drop policy if exists "own rows" on chronicle;
drop policy if exists "own rows" on triage;
create policy "own rows" on chronicle for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on triage for all using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on all tables in schema public to authenticated;
