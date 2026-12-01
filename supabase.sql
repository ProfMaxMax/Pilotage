-- Pilotage pédagogique : table des données, une ligne par compte.
-- À coller dans Supabase → SQL Editor → New query, puis « Run ».
create table if not exists public.pilotage (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Chaque compte ne voit et ne modifie que sa propre ligne.
alter table public.pilotage enable row level security;

create policy "lire ses données" on public.pilotage
  for select using (auth.uid() = user_id);
create policy "créer ses données" on public.pilotage
  for insert with check (auth.uid() = user_id);
create policy "modifier ses données" on public.pilotage
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
