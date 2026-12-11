-- Phase 2b: turn raw OSINT into crew-attributed events the app can show.
-- Mock rows stay in place (and in the mock schema) tagged origin = 'mock'; public reads only see origin = 'osint'.

do $$ declare t text; begin
  foreach t in array array['crews', 'events', 'personas', 'infrastructure', 'victim_signals'] loop
    execute format('alter table public.%I add column if not exists origin text not null default ''mock''', t);
    execute format('alter table public.%I alter column origin set default ''osint''', t);
    execute format('drop policy if exists "public read" on public.%I', t);
    execute format('create policy "public read" on public.%I for select using (origin = ''osint'')', t);
  end loop;
end $$;

alter table public.events add column if not exists source_url text, add column if not exists raw_item_id bigint;
alter table public.raw_items add column if not exists promoted_at timestamptz;
create index if not exists raw_items_promote_idx on public.raw_items (id) where promoted_at is null;

-- Case-insensitive Postgres regexes that attribute an item to a crew. Private, like raw_items.
create table if not exists public.crew_patterns (crew_id text not null references public.crews (id), pattern text not null, primary key (crew_id, pattern));
alter table public.crew_patterns enable row level security;

-- Publicly documented Com-linked crews. Aliases are vendor names from public reporting.
insert into public.crews (id, name, is_cluster, branch, tier, status, aliases, etymology, summary, confidence, origin) values
('scattered-spider', 'Scattered Spider', false, 'hacking_fraud', 'III', 'active',
 '["Octo Tempest (Microsoft)", "UNC3944 (Mandiant)", "Muddled Libra (Unit 42)", "0ktapus (Group-IB)", "Scatter Swine (Okta)"]',
 'CrowdStrike name: "Spider" is its suffix for eCrime groups. Microsoft tracks it as Octo Tempest (Tempest = financially motivated), Mandiant as UNC3944 (an uncategorised cluster), Unit 42 as Muddled Libra.',
 'English-speaking Com-linked crew known for help-desk phone social engineering, SIM swaps and data-theft extortion against large companies.', 'Confirmed', 'osint'),
('shinyhunters', 'ShinyHunters', false, 'hacking_fraud', 'III', 'active', '["UNC6040 (Google, overlapping activity)"]',
 'Self-chosen name. Public reporting ties its recent campaigns to members of Scattered Spider and LAPSUS$.',
 'Data-theft and extortion crew behind large breaches whose data is sold or leaked online.', 'Confirmed', 'osint'),
('slsh', 'Scattered LAPSUS$ Hunters', false, 'hacking_fraud', 'III', 'active', '["SLSH"]',
 'Self-chosen name combining Scattered Spider, LAPSUS$ and ShinyHunters, used from 2025.',
 'Collective brand used for extortion and leak campaigns by members of Scattered Spider, LAPSUS$ and ShinyHunters.', 'Corroborated', 'osint'),
('lapsus', 'LAPSUS$', false, 'hacking_fraud', 'III', 'disrupted', '["DEV-0537 (Microsoft)", "Strawberry Tempest (Microsoft)"]',
 'Self-chosen name. Microsoft first tracked it as DEV-0537 (a developing cluster), later as Strawberry Tempest. Several members were arrested in 2022.',
 'Data-theft and extortion group that breached major technology companies in 2021-22, largely through insiders and SIM swaps.', 'Confirmed', 'osint'),
('764', '764', false, 'extortion', 'I', 'active', '[]',
 'Self-chosen name, reportedly taken from part of a ZIP code in its founder''s home town.',
 'Network that coerces minors into sexual exploitation, self-harm and violence; the FBI treats it as nihilistic violent extremism.', 'Confirmed', 'osint'),
('cvlt', 'CVLT', false, 'extortion', 'I', 'active', '[]', 'Self-chosen name ("cult").',
 'Com group linked in public reporting to the sextortion and exploitation of minors.', 'Corroborated', 'osint'),
('no-lives-matter', 'No Lives Matter', false, 'violence_for_hire', 'I', 'active', '["NLM"]', 'Self-chosen name.',
 'Violent Com offshoot linked to 764 in public reporting; promotes real-world violence.', 'Corroborated', 'osint')
on conflict (id) do nothing;

insert into public.crew_patterns (crew_id, pattern) values
('scattered-spider', '\mscattered spider\M'), ('scattered-spider', '\mocto tempest\M'), ('scattered-spider', '\munc3944\M'),
('scattered-spider', '\mmuddled libra\M'), ('scattered-spider', '\m0ktapus\M'), ('scattered-spider', '\mscatter swine\M'),
('shinyhunters', '\mshiny ?hunters\M'), ('shinyhunters', '\munc6040\M'),
('slsh', '\mscattered lapsus\$? ?hunters'), ('slsh', '\mSLSH\M'),
('lapsus', '\mlapsus\$?(?! ?hunters)'), ('lapsus', '\mdev-0537\M'), ('lapsus', '\mstrawberry tempest\M'),
('764', '\m764 (network|group|members?|cult|inferno)\M'), ('764', '\mmembers? of 764\M'), ('764', '\mthe 764\M'),
('cvlt', '\mcvlt\M'),
('no-lives-matter', '\mno lives matter\M')
on conflict do nothing;

-- Promotes unprocessed raw items: one event per (item, matched crew). Items that match no crew, or whose country
-- can't be placed, stay raw. Summaries are public headlines; no personas or infrastructure are derived.
create or replace function public.promote_raw_items() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  r record; c record; txt text; iso text; typ text; conf text; n integer := 0; touched text[] := '{}';
begin
  for r in select * from public.raw_items where full_text and promoted_at is null order by id limit 2000 loop
    txt := coalesce(r.title, '') || E'\n' || left(coalesce(r.body, ''), 8000);

    select k.iso2 into iso from (
      select co.iso2, (select count(*) from regexp_matches(txt, '\m(' || array_to_string(array[co.name] || coalesce(x.extra, '{}'), '|') || ')(?![A-Za-z])', 'g')) hits
      from public.countries co
      left join (values ('US', array['U\.S\.', 'US', 'USA', 'American']), ('GB', array['UK', 'U\.K\.', 'Britain', 'British'])) x(iso2, extra) on x.iso2 = co.iso2
    ) k where k.hits > 0 order by k.hits desc limit 1;
    iso := coalesce(iso, case when r.source in ('doj', 'fbi', 'ic3', 'courtlistener') then 'US' when r.source = 'nca' then 'GB' end,
      (select co.iso2 from public.countries co where co.name = r.meta->>'sourcecountry'));

    typ := case
      when txt ~* '\m(sentenced|sentencing|pleaded guilty|pleads guilty|convicted)\M' then 'sentencing'
      when txt ~* '\m(arrest\w*|charged|charges|indict\w*|extradit\w*)\M' then 'arrest_or_charge'
      when r.source in ('fbi', 'ic3') or r.title ~* '\m(warn\w*|advisory|alert)\M' then 'advisory'
      when txt ~* '\m(breach\w*|leak\w*|stolen|extort\w*|ransom\w*)\M' then 'breach_or_extortion'
      else 'report' end;
    conf := case
      when r.source in ('doj', 'fbi', 'ic3', 'nca', 'europol', 'courtlistener') then 'Confirmed'
      when r.source in ('krebs', 'unit42', 'microsoft', 'crowdstrike') then 'Corroborated'
      else 'Unverified' end;

    if iso is not null then
      for c in select distinct p.crew_id from public.crew_patterns p where txt ~* p.pattern loop
        insert into public.events (id, ts, type, country, crew_id, summary, confidence, origin, source_url, raw_item_id)
        select 'OSN-' || r.id || '-' || c.crew_id, coalesce(r.published_at, r.fetched_at), typ, iso, c.crew_id, left(coalesce(nullif(r.title, ''), r.url), 300), conf, 'osint', r.url, r.id
        where not exists (select 1 from public.events e where e.origin = 'osint' and e.crew_id = c.crew_id and lower(e.summary) = lower(left(coalesce(nullif(r.title, ''), r.url), 300)))
        on conflict (id) do nothing;
        if found then n := n + 1; touched := touched || c.crew_id::text; end if;
      end loop;
    end if;
    update public.raw_items set promoted_at = now() where id = r.id;
  end loop;

  update public.crews cr set
    countries = coalesce((select array_agg(s.country order by s.k desc) from (select e.country, count(*) k from public.events e where e.crew_id = cr.id group by e.country) s), '{}'),
    first_seen = (select min(e.ts)::date from public.events e where e.crew_id = cr.id),
    last_seen = (select max(e.ts)::date from public.events e where e.crew_id = cr.id),
    status = case when cr.status in ('disrupted', 'split', 'rebranded') then cr.status
      when (select max(e.ts) from public.events e where e.crew_id = cr.id) > now() - interval '30 days' then 'active' else 'quiet' end,
    updated_at = now()
  where cr.id = any (touched);
  return n;
end $$;
revoke execute on function public.promote_raw_items() from public, anon, authenticated;
