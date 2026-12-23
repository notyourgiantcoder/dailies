create table recordings (
  id text primary key,
  owner_id text not null,
  title text not null,
  status text not null check (status in ('recording', 'ready')),
  duration_ms integer not null default 0,
  camera_offset_ms integer not null default 0,
  tracks jsonb not null,
  edit jsonb not null,
  created_at timestamptz not null default now()
);
create index recordings_by_owner on recordings (owner_id, created_at desc);

create table comments (
  id text primary key,
  recording_id text not null references recordings (id) on delete cascade,
  author text not null,
  body text not null,
  at_ms integer not null,
  created_at timestamptz not null default now()
);
create index comments_by_recording on comments (recording_id, at_ms);

-- Only the server talks to the database, using the secret key. With no policies,
-- the public key can't read or write anything.
alter table recordings enable row level security;
alter table comments enable row level security;
