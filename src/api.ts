import type {
  CountryDetailResponse,
  CrewDetailResponse,
  CrewsResponse,
  Finding,
  GlossaryResponse,
  MapResponse,
  RoutingResponse,
  SearchResponse,
  TimeWindow,
} from './types';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function get<T>(path: string, params: Record<string, string | undefined> = {}, signal?: AbortSignal): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, v);
  const url = `/api/${path}${qs.toString() ? `?${qs}` : ''}`;
  let res: Response;
  try {
    res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'Network error: could not reach the API.');
  }
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body && typeof body.error === 'string') msg = body.error;
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, msg);
  }
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('json')) throw new ApiError(res.status, 'The API returned something that is not JSON.');
  return (await res.json()) as T;
}

export const api = {
  map: (window: TimeWindow, branch?: string, crew?: string, signal?: AbortSignal) =>
    get<MapResponse>('map', { window, branch, crew }, signal),
  crews: (window: TimeWindow, signal?: AbortSignal) => get<CrewsResponse>('crews', { window }, signal),
  crew: (id: string, signal?: AbortSignal) => get<CrewDetailResponse>('crew', { id }, signal),
  country: (iso2: string, window: TimeWindow, signal?: AbortSignal) =>
    get<CountryDetailResponse>('country', { iso2, window }, signal),
  search: (q: string, signal?: AbortSignal) => get<SearchResponse>('search', { q }, signal),
  routing: (country: string, finding: Finding, signal?: AbortSignal) =>
    get<RoutingResponse>('routing', { country, finding }, signal),
  glossary: (signal?: AbortSignal) => get<GlossaryResponse>('glossary', {}, signal),
};
