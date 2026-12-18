CREATE TABLE IF NOT EXISTS kv(k text primary key,v jsonb not null);
CREATE TABLE IF NOT EXISTS sessions(id text primary key,expires timestamptz not null);
CREATE TABLE IF NOT EXISTS events(id bigserial primary key,at timestamptz default now(),label text not null);
CREATE TABLE IF NOT EXISTS attempts(at timestamptz default now());
