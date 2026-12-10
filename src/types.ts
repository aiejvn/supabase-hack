export type Confidence = 'Confirmed' | 'Corroborated' | 'Unverified' | 'Disputed';
export type Branch = 'hacking_fraud' | 'extortion' | 'violence_for_hire';
export type Tier = 'I' | 'II' | 'III';
export type CrewStatus = 'active' | 'quiet' | 'split' | 'disrupted' | 'rebranded';
export type Trend = 'rising' | 'steady' | 'cooling';
export type TimeWindow = '24h' | '7d' | '30d' | '90d';
export type Finding = 'child' | 'cyber' | 'violence' | 'platform' | 'personal' | 'org_creds';

export interface Event {
  id: string;
  ts: string;
  type: string;
  country: string;
  crew_id: string;
  crew_name: string;
  infra_id: string | null;
  summary: string;
  confidence: Confidence;
}

export interface Crew {
  id: string;
  name: string;
  is_cluster: boolean;
  branch: Branch;
  tier: Tier;
  status: CrewStatus;
  aliases: string[];
  etymology: string;
  summary: string;
  countries: string[];
  confidence: Confidence;
  first_seen: string;
  last_seen: string;
}

export interface CrewWithStats extends Crew {
  events_window: number;
  events_prev_window: number;
  trend: Trend;
  spark: number[];
}

export interface MapCountry {
  iso2: string;
  num: string;
  name: string;
  lon: number;
  lat: number;
  events: number;
  heat: number;
  trend: Trend;
  top_crews: { id: string; name: string; count: number }[];
  victim_signals: number;
}

export interface MapLink {
  from: string;
  to: string;
  crew_id: string;
  crew_name: string;
  weight: number;
}

export interface MapResponse {
  window: TimeWindow;
  as_of: string;
  totals: { events: number; countries: number; crews_active: number };
  summary: string;
  countries: MapCountry[];
  links: MapLink[];
  recent: Event[];
}

export interface CrewsResponse {
  crews: CrewWithStats[];
}

export interface Persona {
  id: string;
  handle: string;
  platforms: string[];
  crew_ids: string[];
  confidence: Confidence;
  first_seen: string;
  last_seen: string;
}

export interface Infrastructure {
  id: string;
  type: string;
  identifier: string;
  invite_link: string | null;
  crew_ids: string[];
  confidence: Confidence;
  first_seen: string;
  last_seen: string;
}

export interface CrewDetailResponse {
  crew: Crew;
  personas: Persona[];
  infrastructure: Infrastructure[];
  events: Event[];
  daily: { date: string; count: number }[];
  related_crews: { id: string; name: string; via: string }[];
}

export interface CountryDetailResponse {
  country: { iso2: string; name: string };
  summary: string;
  trend: Trend;
  crews: { id: string; name: string; branch: Branch; count: number }[];
  events: Event[];
  victim_signals: { category: string; count: number }[];
}

export interface SearchResponse {
  crews: Crew[];
  personas: Persona[];
  infrastructure: Infrastructure[];
  countries: { iso2: string; name: string }[];
}

export interface RoutingResponse {
  region: string;
  country_name: string;
  finding: Finding;
  contacts: { body: string; url: string | null; last_verified: string }[];
}

export interface GlossaryResponse {
  terms: { term: string; definition: string }[];
}

export type PanelState =
  | { kind: 'overview' }
  | { kind: 'country'; iso2: string }
  | { kind: 'crew'; id: string };
