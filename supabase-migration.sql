-- Εκτέλεσε το SQL στο Supabase SQL Editor ΜΟΝΟ μία φορά.
-- Προσθέτει πεδία που χρησιμοποιεί ήδη η εφαρμογή και τον πίνακα υπαλλήλων.

alter table public.projects
  add column if not exists status text default 'Σε εξέλιξη',
  add column if not exists location text,
  add column if not exists start_date date;

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  name text not null,
  phone text,
  email text,
  notes text
);

alter table public.employees enable row level security;

drop policy if exists "auth all" on public.employees;
create policy "auth all"
  on public.employees
  for all
  to authenticated
  using (true)
  with check (true);
