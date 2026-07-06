create table if not exists early_access_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  pathway text not null,
  blocker text,
  created_at timestamptz default now()
);
