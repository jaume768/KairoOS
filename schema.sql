CREATE TABLE IF NOT EXISTS kv(k text primary key,v jsonb not null);
CREATE TABLE IF NOT EXISTS sessions(id text primary key,expires timestamptz not null);
CREATE TABLE IF NOT EXISTS events(id bigserial primary key,at timestamptz default now(),label text not null);
CREATE TABLE IF NOT EXISTS attempts(at timestamptz default now());
CREATE TABLE IF NOT EXISTS images(id uuid primary key,at timestamptz not null default now(),product text not null,scene text not null,person text not null,view text not null,ratio text not null,brief text not null default '',cost numeric(8,4),error text,data bytea);
