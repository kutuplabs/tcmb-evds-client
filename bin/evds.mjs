#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { fetchSeries, ATTRIBUTION } from '../lib/evds.mjs';
const a = process.argv.slice(2);
const get = (f) => { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : undefined; };
if (a.includes('--version') || a.includes('-v')) { console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version); process.exit(0); }
if (!a.length || a.includes('--help') || a.includes('-h')) {
  console.log('Usage: EVDS_KEY=<your key> evds-get --series TP.DK.USD.A[,more] --from 2026-12-01 --to 2026-12-19 [--frequency 1] [--csv]');
  process.exit(a.length ? 0 : 1);
}
// A mistyped option must not be ignored: the answer would be for another query.
const VALUE = ['--series', '--from', '--to', '--frequency'];
for (let i = 0; i < a.length; i++) {
  const value = VALUE.includes(a[i]);
  if (!value && a[i] !== '--csv') { console.error(`error: unknown option ${a[i]} (see --help)`); process.exit(1); }
  if (value && (!a[i + 1] || a[i + 1].startsWith('--'))) { console.error(`error: ${a[i]} needs a value (see --help)`); process.exit(1); }
  if (value) i++;
}
const missing = VALUE.slice(0, 3).filter((f) => !a.includes(f));
if (missing.length) { console.error(`error: missing ${missing.join(', ')} (see --help)`); process.exit(1); }
try {
  const rows = await fetchSeries(
    { series: get('--series'), startDate: get('--from'), endDate: get('--to'), frequency: get('--frequency') },
    { key: process.env.EVDS_KEY });
  if (a.includes('--csv')) {
    const cols = Object.keys(rows[0]);
    console.log([cols.join(','), ...rows.map((r) => cols.map((c) => r[c] ?? '').join(','))].join('\n'));
  } else console.log(JSON.stringify(rows, null, 2));
  console.error(ATTRIBUTION);
} catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
