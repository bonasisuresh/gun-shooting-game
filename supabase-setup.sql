-- Run this in Supabase Dashboard -> SQL Editor
-- Creates a table where you can directly insert (player_id, password) rows
-- for people allowed to play High Mode.

create table if not exists public.high_mode_access (
  player_id text primary key,
  password text not null,
  active boolean not null default true,
  best_high_score integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Lock down direct table access so browsers cannot read passwords with the anon key.
alter table public.high_mode_access enable row level security;

-- Secure server-side login check called by the game
create or replace function public.verify_high_mode_login(p_id text, p_password text)
returns table (
  allowed boolean,
  player_id text,
  best_high_score integer
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    true as allowed,
    h.player_id,
    h.best_high_score
  from public.high_mode_access h
  where lower(h.player_id) = lower(trim(p_id))
    and h.password = p_password
    and h.active = true
  limit 1;
end;
$$;

-- Secure server-side best score update for verified High Mode players
create or replace function public.save_high_mode_score(p_id text, p_password text, p_score integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_best integer;
begin
  update public.high_mode_access h
  set best_high_score = greatest(h.best_high_score, greatest(0, p_score)),
      updated_at = now()
  where lower(h.player_id) = lower(trim(p_id))
    and h.password = p_password
    and h.active = true
  returning h.best_high_score into v_best;

  return coalesce(v_best, 0);
end;
$$;

grant execute on function public.verify_high_mode_login(text, text) to anon, authenticated;
grant execute on function public.save_high_mode_score(text, text, integer) to anon, authenticated;

-- EXAMPLE: Insert users who should have High Mode access (change IDs & passwords!)
insert into public.high_mode_access (player_id, password, active)
values
  ('vip01', 'pass1234', true),
  ('vip02', 'pass5678', true)
on conflict (player_id) do nothing;
