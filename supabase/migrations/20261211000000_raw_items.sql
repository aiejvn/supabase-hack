-- Phase 2: raw OSINT collected by the `collect` Edge Function.
-- RLS is on with no policies, so only the service role can read or write these tables.
-- Full text may contain real names and victim details; it must never be exposed through the public key.

create table if not exists public.raw_items (
  id bigint generated always as identity primary key,
  source text not null,              -- source id from the collector config, e.g. 'doj', 'gdelt', 'tg:<channel>'
  url text not null,
  title text,
  published_at timestamptz,
  fetched_at timestamptz not null default now(),
  body text,                          -- plain text, capped at ~50 KB
  full_text boolean not null default false, -- true once body is the full text, or the page fetch failed (see meta.fetch_error)
  matched text[] not null default '{}',     -- watch terms found in title/body
  meta jsonb not null default '{}',
  unique (source, url)
);
create index if not exists raw_items_published_idx on public.raw_items (published_at desc);
create index if not exists raw_items_backfill_idx on public.raw_items (fetched_at) where not full_text;
alter table public.raw_items enable row level security;

create table if not exists public.source_state (
  source text primary key,
  cursor text,                        -- newest published_at seen (ISO)
  last_run timestamptz,
  last_error text,
  items_total bigint not null default 0
);
alter table public.source_state enable row level security;
