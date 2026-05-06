create table if not exists public.user_guide_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  completed_items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_guide_progress_user_id_key unique (user_id)
);

alter table public.user_guide_progress enable row level security;

create policy "Users can read their own guide progress"
  on public.user_guide_progress
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own guide progress"
  on public.user_guide_progress
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own guide progress"
  on public.user_guide_progress
  for update
  using (auth.uid() = user_id);
