-- LAST CALL — Supabase schema. Run this once in a new project's SQL editor.
-- Durability layer only: the realtime path is Ably (see src/lib/ably.ts).
-- No auth system — anon key + permissive RLS, same trust model as ipa_game
-- (the room code is obscurity-based access, not real access control).

create table if not exists rooms (
  id                uuid primary key default gen_random_uuid(),
  code              varchar(4) not null unique,
  phase             text not null default 'lobby' check (phase in ('lobby', 'game')),
  current_game_id   text check (current_game_id in ('liars-club', 'chopping-block', 'final-stand')),
  host_session_id   uuid,
  host_claimed_at   timestamptz,
  game_snapshot     jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists players (
  id           text primary key,
  room_id      uuid not null references rooms(id) on delete cascade,
  name         text not null,
  avatar       text not null,
  score        integer not null default 0,
  ghost        boolean not null default false,
  connected    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists players_room_id_idx on players (room_id);
create index if not exists rooms_code_idx on rooms (code);

create or replace function set_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

drop trigger if exists rooms_updated_at on rooms;
create trigger rooms_updated_at before update on rooms
  for each row execute function set_updated_at();

drop trigger if exists players_updated_at on players;
create trigger players_updated_at before update on players
  for each row execute function set_updated_at();

alter table rooms enable row level security;
alter table players enable row level security;

drop policy if exists "rooms anon select" on rooms;
create policy "rooms anon select" on rooms for select to anon using (true);
drop policy if exists "rooms anon insert" on rooms;
create policy "rooms anon insert" on rooms for insert to anon with check (true);
drop policy if exists "rooms anon update" on rooms;
create policy "rooms anon update" on rooms for update to anon using (true) with check (true);

drop policy if exists "players anon select" on players;
create policy "players anon select" on players for select to anon using (true);
drop policy if exists "players anon insert" on players;
create policy "players anon insert" on players for insert to anon with check (true);
drop policy if exists "players anon update" on players;
create policy "players anon update" on players for update to anon using (true) with check (true);
drop policy if exists "players anon delete" on players;
create policy "players anon delete" on players for delete to anon using (true);
