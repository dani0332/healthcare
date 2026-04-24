-- 1. Add threading to notes table
alter table notes add column if not exists parent_id uuid references notes(id) on delete cascade;
alter table notes add column if not exists depth int not null default 0;
alter table notes add column if not exists is_pinned boolean not null default false;
alter table notes add column if not exists is_deleted boolean not null default false;

-- 2. Well-wishes submissions table
create table if not exists well_wishes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references care_profiles(id) on delete cascade,
  sender_name text not null,
  sender_email text,
  message text not null check (char_length(message) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz default now()
);

-- 3. Public page settings on qr_visibility
alter table qr_visibility add column if not exists well_wishes_enabled boolean not null default false;
alter table qr_visibility add column if not exists public_slug text unique;
alter table qr_visibility add column if not exists public_page_bio text;

-- 4. RLS for well_wishes
alter table well_wishes enable row level security;

create policy "Public can submit well wishes"
  on well_wishes for insert
  with check (status = 'pending');

create policy "Public can view approved well wishes"
  on well_wishes for select
  using (status = 'approved');

create policy "Admin can view all well wishes"
  on well_wishes for select
  using (
    profile_id in (
      select profile_id from care_circle_members
      where user_id = auth.uid() and role = 'admin'
    )
  );

create policy "Admin can moderate well wishes"
  on well_wishes for update
  using (
    profile_id in (
      select profile_id from care_circle_members
      where user_id = auth.uid() and role = 'admin'
    )
  );

-- 5. Performance indexes
create index if not exists notes_parent_id_idx on notes(parent_id);
create index if not exists notes_profile_id_idx on notes(profile_id);
create index if not exists well_wishes_profile_id_status_idx on well_wishes(profile_id, status);
create index if not exists qr_visibility_public_slug_idx on qr_visibility(public_slug);
