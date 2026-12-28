-- Squad66 database. Paste all of this into Supabase > SQL Editor and press Run once.

create table squads (
  code text primary key,                 -- the code in the join link, like K7MPQ2
  name text not null,
  prizes jsonb not null,                 -- a copy of PRIZES from squad.py when the squad started
  created_at timestamptz not null default now()
);

create table members (
  id bigint generated always as identity primary key,
  squad_code text not null references squads(code) on delete cascade,
  name text not null,
  secret uuid not null default gen_random_uuid(),  -- works like a password, kept on that person's phone
  start_tickets int not null default 0,            -- tickets earned before joining
  joined_day date not null
);

create table activities (
  id bigint generated always as identity primary key,
  squad_code text not null references squads(code) on delete cascade,
  member_id bigint not null references members(id) on delete cascade,
  kind text not null check (kind in ('workout', 'prize')),
  title text not null,
  minutes int not null default 0,        -- only used by workouts
  cost int not null default 0,           -- only used by prizes
  given_by text,                         -- only used by prizes: who gave it. Empty means still waiting
  day date not null,
  created_at timestamptz not null default now()
);

-- One workout per person per day, even if two requests arrive at the same moment
create unique index one_workout_a_day on activities (member_id, day) where kind = 'workout';

create table cheers (
  activity_id bigint not null references activities(id) on delete cascade,
  member_id bigint not null references members(id) on delete cascade,
  primary key (activity_id, member_id)   -- one cheer per person per activity
);

-- Lock every table. With no policies, browsers cannot read or write anything directly.
alter table squads enable row level security;
alter table members enable row level security;
alter table activities enable row level security;
alter table cheers enable row level security;

-- Only our Flask server (which uses the secret key) may use the tables.
grant select, insert, update, delete on squads, members, activities, cheers to service_role;
