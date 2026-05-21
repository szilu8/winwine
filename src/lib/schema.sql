-- ============================================================
-- WinWine — Supabase SQL Schema
-- Run this in your Supabase project: SQL Editor → New Query
-- ============================================================

-- ROOMS
create table if not exists rooms (
  id          uuid primary key default gen_random_uuid(),
  code        text unique not null,       -- e.g. "AB123"
  name        text not null,
  admin_id    uuid not null,
  closed      boolean not null default false,
  closed_at   timestamptz,
  created_at  timestamptz not null default now()
);

-- Auto-delete rooms 48h after closing (via pg_cron or manual cleanup)
-- We handle this in the app by filtering closed_at < now() - interval '48 hours'

-- PLAYERS  (one row per person per room)
create table if not exists players (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid not null references rooms(id) on delete cascade,
  name        text not null,
  joined_at   timestamptz not null default now(),
  unique(room_id, name)
);

-- DRINKS logged by each player
create table if not exists drinks (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid not null references rooms(id) on delete cascade,
  player_id   uuid not null references players(id) on delete cascade,
  name        text not null,
  icon        text not null default '🍹',
  cl          numeric not null,
  pct         numeric not null,
  grams       numeric not null,
  logged_at   timestamptz not null default now()
);

-- CUSTOM DRINK TYPES shared within a room (the "Other" drinks)
create table if not exists custom_drinks (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid not null references rooms(id) on delete cascade,
  name        text not null,
  pct         numeric not null,
  created_at  timestamptz not null default now(),
  unique(room_id, name)
);

-- CHAT messages
create table if not exists messages (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid not null references rooms(id) on delete cascade,
  player_id   uuid not null references players(id) on delete cascade,
  player_name text not null,
  content     text not null,
  reactions   jsonb not null default '{}',
  created_at  timestamptz not null default now()
);

-- ============================================================
-- Row Level Security — public anon access (no auth needed)
-- The anon key is fine since rooms are code-protected.
-- ============================================================
alter table rooms         enable row level security;
alter table players       enable row level security;
alter table drinks        enable row level security;
alter table custom_drinks enable row level security;
alter table messages      enable row level security;

-- Allow full anon access (room code acts as the "password")
create policy "anon all rooms"         on rooms         for all to anon using (true) with check (true);
create policy "anon all players"       on players       for all to anon using (true) with check (true);
create policy "anon all drinks"        on drinks        for all to anon using (true) with check (true);
create policy "anon all custom_drinks" on custom_drinks for all to anon using (true) with check (true);
create policy "anon all messages"      on messages      for all to anon using (true) with check (true);

-- ============================================================
-- Realtime: enable for live leaderboard + chat
-- ============================================================
alter publication supabase_realtime add table drinks;
alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table players;
alter publication supabase_realtime add table custom_drinks;
