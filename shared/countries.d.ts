export interface Country {
  iso2: string;
  /** world-atlas numeric id, zero-padded to 3 chars, e.g. "036" */
  num: string;
  name: string;
  lon: number;
  lat: number;
  weight: number;
  /** UTC offset in hours */
  utc: number;
}
export declare const COUNTRIES: Country[];
export declare const BY_ISO: Record<string, Country>;
export declare const BY_NUM: Record<string, Country>;
export declare function regionFor(iso2: string): 'US' | 'UK' | 'CA' | 'AU' | 'NZ' | 'IN' | 'EU' | 'OTHER';
