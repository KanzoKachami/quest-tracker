-- Этап 2: входящие + ИИ. Вставить в Supabase → SQL Editor → Run

-- Входящие: всё, что ты закидываешь ("сломалась машина")
create table inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text text not null,
  status text not null default 'new'
    check (status in ('new','clarifying','done')),
  questions jsonb,                 -- уточняющие вопросы от ИИ
  answers jsonb,                   -- твои ответы
  quest_id uuid references quests(id) on delete set null,
  created_at timestamptz default now()
);
alter table inbox enable row level security;
create policy "own rows" on inbox for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Квестам из входящих нужна сфера и срочность (у них может не быть цели)
alter table quests add column sphere text;
alter table quests add column urgent boolean default false;
