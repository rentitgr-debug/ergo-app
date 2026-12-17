-- Τρέξε το στο Supabase > SQL Editor
create table clients (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(),
  name text not null, phone text, email text, address text, notes text);
create table engineers (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(),
  name text not null, phone text, email text, notes text);
create table projects (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(),
  name text not null, client_id uuid references clients(id) on delete set null,
  engineer_id uuid references engineers(id) on delete set null,
  notes text default '', drawing jsonb default '[]', scale numeric default 100);
create table workdays (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(),
  project_id uuid references projects(id) on delete cascade, worker text not null,
  day date not null, hours numeric, amount numeric not null);
create table materials (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(),
  project_id uuid references projects(id) on delete cascade, description text not null,
  day date, amount numeric not null);
create table payments (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(),
  kind text not null check (kind in ('client','engineer')),
  client_id uuid references clients(id) on delete set null,
  engineer_id uuid references engineers(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  amount numeric not null, day date not null, note text);

-- Πρόσβαση μόνο σε συνδεδεμένο χρήστη
do $$ declare t text; begin
  foreach t in array array['clients','engineers','projects','workdays','materials','payments'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "auth all" on %I for all to authenticated using (true) with check (true)', t);
  end loop; end $$;
