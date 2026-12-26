#!/usr/bin/env node
import { fetchSeries, ATTRIBUTION } from '../lib/evds.mjs';
const a = process.argv.slice(2);
const get = (f) => { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : undefined; };
if (!a.length || a.includes('--help')) {
  console.log('Usage: EVDS_KEY=<your key> evds-get --series TP.DK.USD.A[,more] --from 2026-12-01 --to 2026-12-19 [--frequency 1] [--csv]');
  process.exit(a.length ? 0 : 1);
}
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
