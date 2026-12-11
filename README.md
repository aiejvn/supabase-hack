# A secret network recruits kids online. We put it on a map.

**ComSight** shows where the Com is active, worldwide, live. Built in one hackathon. Open to anyone.

Every hunt starts here.

**[I'm a hunter → Open the map](https://comsight.vercel.app)** &nbsp;&nbsp;|&nbsp;&nbsp; **[I'm new → Start in 60 seconds](#new-here-start-in-60-seconds)**

---

## Why it matters

The Com is a loose network of small online crime crews. They recruit kids.
The intel on them is scattered across forums, reports and private notes.
ComSight pulls it into one hub, so the next hunt starts with the full picture.

## For hunters

- **God's-eye world map.** Real satellite imagery with activity heat, live events, links between countries and victim signals. Click a country and the camera flies in.
- **Crew watchlist.** Every tracked crew with trends and sparklines. Spot who is rising before anyone else does.
- **Crew pages.** Tiers on the US Defense Science Board scale (I–VI), personas, infrastructure and one-click pivots.
- **Name etymology.** See how a crew got its name across vendors: CrowdStrike animals (Spider = eCrime), Microsoft weather (Tempest), Mandiant UNC / FIN / APT. Unnamed clusters stay `COM-C###` until they are promoted.
- **Time windows.** Flip between 24h, 7d, 30d and 90d.
- **Search.** Handles, crews, countries, indicators. Type and go.

## New here? Start in 60 seconds

1. **Open the map** at [comsight.vercel.app](https://comsight.vercel.app).
2. **Click a country.** You get a plain-English summary of what is happening there.
3. **Found something worrying? Hit "Report this".** The guide asks three things: is anyone in danger, what did you find, and which country.
4. **Get the right place to report it.** ComSight names the agency (NCMEC, IWF, CEOP, Cybertip.ca, eSafety, CISA / IC3, NCSC and more) and gives you copy-ready text. You send it yourself. ComSight never sends reports for you.

> **Never contact or confront anyone involved.** Your job is to report it to the right place.
> **If someone is in immediate danger, call emergency services first.**

## Plug in your agent

ComSight speaks MCP. Read-only, no auth. Point any MCP-capable agent at it.

```bash
claude mcp add --transport http comsight https://comsight.vercel.app/mcp
```

Or drop this into your MCP config:

```json
{ "mcpServers": { "comsight": { "type": "http", "url": "https://comsight.vercel.app/mcp" } } }
```

Prefer clicking? Use the **Connect agent** button in the app.

| Tool | What it does |
|---|---|
| `list_crews` | Watchlist of crews with tier, trend and activity |
| `get_crew` | Full crew profile: names, personas, infrastructure |
| `get_events` | Events filtered by crew, country or time window |
| `get_map` | Country-level heat and cross-border links |
| `pivot` | Find everything connected to a handle or indicator |
| `get_routing` | The right agency to report to, by country and finding |
| `explain_term` | Plain-English glossary lookups |
| `get_updates` | New events `since` a cursor; returns `next_cursor` for polling |

## Guardrails

- **No child abuse material is ever stored.** Anything like that is routed to hotlines.
- **Handles are never linked to real names.**
- **Victim data shows up only as aggregate counts.**
- **Never engage actors.** Not in the app, not through the API, not through agents.

## Status & roadmap

**Status:** the fictional sample data is gone. A collector now pulls public, open-source reporting into a private raw store every 15 minutes. The map and watchlist stay empty until raw items are turned into crew-attributed events (next step).

**Next:**
- Turn raw collected items into crew-attributed events
- Trader-style dashboard panels
- Broadening coverage beyond the Com

## Run it locally

```bash
npm install
npm run dev                    # Vite frontend, proxies /api to :3000
npx vercel dev --listen 3000   # API (run in a second terminal)
npm run build                  # production build
```

**Stack:** React + TypeScript (Vite), Vercel serverless functions (JS), Supabase (Postgres, public read-only via RLS).

## Collection

`supabase/functions/collect` is a Supabase Edge Function, run every 15 minutes by `pg_cron`. Every source is public:
DOJ press releases, FBI, IC3, NCA, Europol, GDELT, Google News searches, KrebsOnSecurity, Unit 42, Microsoft Security and CrowdStrike blogs, plus CourtListener (if `COURTLISTENER_TOKEN` is set) and public Telegram channel previews (if `TELEGRAM_CHANNELS` is set).

Items land in `raw_items` with full text. That table has **no public read policy**: full text can contain real names, so only the service role can read it. Media is never downloaded.

```bash
supabase db push                                   # creates raw_items + source_state
supabase secrets set CRON_SECRET=<random>          # optional: COURTLISTENER_TOKEN, TELEGRAM_CHANNELS=a,b
supabase functions deploy collect --no-verify-jwt  # auth is the x-cron-secret header
# then in the SQL editor: store the same secret in Vault and run supabase/cron.sql
# one-time: supabase/remove_mock_data.sql clears the Phase 1 sample data; seed/ holds the real reference data
```

## REST API

| Route | Returns |
|---|---|
| `GET /api/map` | Country heat, events and links for the map |
| `GET /api/crews` | Crew watchlist |
| `GET /api/crew?id=` | One crew in full |
| `GET /api/country?iso2=` | Country summary |
| `GET /api/search?q=` | Search across crews, handles and countries |
| `GET /api/routing?country=&finding=` | Where to report, plus copy-ready text |
| `GET /api/glossary` | Terms in plain English |
| `GET /api/events` | Event feed |
| `GET /api/pivot?value=` | Everything linked to a value |
| `GET /api/updates?since=` | New events since a cursor |
