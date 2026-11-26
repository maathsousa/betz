-- Betz — schema do Supabase
-- Rode este arquivo inteiro no SQL Editor do Supabase (uma vez).
-- Todo acesso é feito pelo servidor com a chave secreta. O RLS fica ligado
-- e sem políticas, então a chave publishable/anon NÃO consegue ler nada.

create table if not exists settings (
  id int primary key,
  access_code text not null,
  min_stake numeric not null default 1,
  max_stake numeric not null default 1000,
  margin numeric not null default 1.06
);

create table if not exists users (
  id uuid primary key,
  name text not null,
  name_key text not null unique,
  password_hash text not null,
  photo text,
  photo_v int,
  height_cm int,
  weight_kg int,
  birth_year int,
  training_per_week int,
  cardio int,
  strength int,
  coordination int,
  bio text,
  blocked boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists sports (
  id uuid primary key,
  name text not null,
  icon text not null,
  color text not null,
  format text not null,          -- duel | duel_draw | multi
  scoring text not null,         -- sets | goals | none
  params jsonb not null default '{}',
  weights jsonb not null default '{}',
  active boolean not null default true,
  sort int not null default 0
);

create table if not exists user_sports (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  sport_id uuid not null references sports(id) on delete cascade,
  years int not null default 0,
  level int not null default 1,
  per_month int not null default 0,
  competed boolean not null default false,
  ovr_delta int not null default 0,
  ovr_override int,
  unique (user_id, sport_id)
);

create table if not exists events (
  id uuid primary key,
  sport_id uuid not null references sports(id),
  title text not null,
  location text,
  starts_at timestamptz not null,
  closes_at timestamptz not null,
  status text not null default 'draft', -- draft | open | settled | cancelled
  max_stake numeric,
  params jsonb not null default '{}',
  result jsonb,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create table if not exists sides (
  id uuid primary key,
  event_id uuid not null references events(id) on delete cascade,
  label text not null,
  members jsonb not null default '[]',
  position int not null default 0
);

create table if not exists markets (
  id uuid primary key,
  event_id uuid not null references events(id) on delete cascade,
  kind text not null,
  label text not null,
  line numeric,
  sort int not null default 0
);

create table if not exists selections (
  id uuid primary key,
  market_id uuid not null references markets(id) on delete cascade,
  event_id uuid not null references events(id) on delete cascade,
  label text not null,
  key text not null,
  base_odd numeric not null,
  odd numeric not null,
  outcome text, -- won | lost | void
  sort int not null default 0
);

create table if not exists tickets (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  stake numeric not null,
  odd numeric not null,
  status text not null default 'pending', -- pending | won | lost | void
  payout numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists legs (
  id uuid primary key,
  ticket_id uuid not null references tickets(id) on delete cascade,
  selection_id uuid not null references selections(id) on delete cascade,
  event_id uuid not null references events(id) on delete cascade,
  odd numeric not null,
  label text not null,
  market_label text not null,
  event_title text not null,
  outcome text
);

create table if not exists login_attempts (
  id uuid primary key,
  key text not null,
  at timestamptz not null default now()
);

create index if not exists idx_selections_event on selections(event_id);
create index if not exists idx_legs_ticket on legs(ticket_id);
create index if not exists idx_legs_event on legs(event_id);
create index if not exists idx_tickets_user on tickets(user_id);
create index if not exists idx_login_attempts_key on login_attempts(key);

alter table settings enable row level security;
alter table users enable row level security;
alter table sports enable row level security;
alter table user_sports enable row level security;
alter table events enable row level security;
alter table sides enable row level security;
alter table markets enable row level security;
alter table selections enable row level security;
alter table tickets enable row level security;
alter table legs enable row level security;
alter table login_attempts enable row level security;

-- Projetos novos do Supabase não liberam as tabelas sozinhos: só a chave secreta (service_role) acessa.
-- anon e authenticated ficam sem nada, então a chave pública não lê nenhuma tabela.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
