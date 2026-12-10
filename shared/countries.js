// Countries used by the mock data. iso2, world-atlas numeric id, name, centroid [lon, lat], weight, UTC offset (hours).
export const COUNTRIES = [
  ['US', '840', 'United States', -98.6, 39.8, 30, -6],
  ['GB', '826', 'United Kingdom', -2, 54, 14, 0],
  ['CA', '124', 'Canada', -106, 56, 9, -5],
  ['AU', '036', 'Australia', 134, -25, 8, 10],
  ['IE', '372', 'Ireland', -8, 53.4, 2, 0],
  ['NZ', '554', 'New Zealand', 174, -41, 2, 12],
  ['DE', '276', 'Germany', 10, 51, 5, 1],
  ['NL', '528', 'Netherlands', 5.3, 52.2, 3, 1],
  ['SE', '752', 'Sweden', 15, 62, 3, 1],
  ['NO', '578', 'Norway', 9, 61, 1.5, 1],
  ['FI', '246', 'Finland', 26, 64, 1.5, 2],
  ['DK', '208', 'Denmark', 9.5, 56, 1.5, 1],
  ['FR', '250', 'France', 2.5, 46.5, 3, 1],
  ['BE', '056', 'Belgium', 4.6, 50.6, 1.2, 1],
  ['ES', '724', 'Spain', -3.7, 40, 1.5, 1],
  ['IT', '380', 'Italy', 12.5, 42.8, 1.2, 1],
  ['PT', '620', 'Portugal', -8, 39.5, 0.6, 0],
  ['PL', '616', 'Poland', 19, 52, 1.2, 1],
  ['CZ', '203', 'Czechia', 15.5, 49.8, 0.6, 1],
  ['AT', '040', 'Austria', 14.5, 47.5, 0.6, 1],
  ['CH', '756', 'Switzerland', 8.2, 46.8, 0.6, 1],
  ['EE', '233', 'Estonia', 25.5, 58.7, 0.5, 2],
  ['LT', '440', 'Lithuania', 23.9, 55.3, 0.5, 2],
  ['RO', '642', 'Romania', 24.9, 45.9, 0.8, 2],
  ['UA', '804', 'Ukraine', 32, 49, 0.8, 2],
  ['GR', '300', 'Greece', 22, 39, 0.5, 2],
  ['TR', '792', 'Turkey', 35, 39, 0.6, 3],
  ['IL', '376', 'Israel', 35, 31.4, 0.5, 2],
  ['AE', '784', 'United Arab Emirates', 54, 24, 0.4, 4],
  ['IN', '356', 'India', 79, 22, 1.2, 5.5],
  ['SG', '702', 'Singapore', 103.8, 1.35, 0.6, 8],
  ['PH', '608', 'Philippines', 122, 12.9, 0.8, 8],
  ['ID', '360', 'Indonesia', 118, -2.5, 0.6, 7],
  ['JP', '392', 'Japan', 138, 36.2, 0.5, 9],
  ['KR', '410', 'South Korea', 127.9, 36.5, 0.4, 9],
  ['MY', '458', 'Malaysia', 102, 4.2, 0.4, 8],
  ['ZA', '710', 'South Africa', 24.7, -29, 0.8, 2],
  ['NG', '566', 'Nigeria', 8.7, 9, 0.7, 1],
  ['KE', '404', 'Kenya', 37.9, 0.2, 0.3, 3],
  ['EG', '818', 'Egypt', 30.8, 26.8, 0.3, 2],
  ['BR', '076', 'Brazil', -52, -10, 1.2, -3],
  ['MX', '484', 'Mexico', -102.5, 23.6, 0.9, -6],
  ['AR', '032', 'Argentina', -63.6, -38, 0.5, -3],
  ['CL', '152', 'Chile', -71, -33, 0.3, -4],
  ['CO', '170', 'Colombia', -74, 4.6, 0.4, -5],
].map(([iso2, num, name, lon, lat, weight, utc]) => ({ iso2, num, name, lon, lat, weight, utc }));

export const BY_ISO = Object.fromEntries(COUNTRIES.map((c) => [c.iso2, c]));
export const BY_NUM = Object.fromEntries(COUNTRIES.map((c) => [c.num, c]));

// Which routing region a country falls under.
const EU = ['IE', 'DE', 'NL', 'SE', 'FI', 'DK', 'FR', 'BE', 'ES', 'IT', 'PT', 'PL', 'CZ', 'AT', 'EE', 'LT', 'RO', 'GR'];
export function regionFor(iso2) {
  if (iso2 === 'US') return 'US';
  if (iso2 === 'GB') return 'UK';
  if (iso2 === 'CA') return 'CA';
  if (iso2 === 'AU') return 'AU';
  if (iso2 === 'NZ') return 'NZ';
  if (iso2 === 'IN') return 'IN';
  if (EU.includes(iso2)) return 'EU';
  return 'OTHER';
}
