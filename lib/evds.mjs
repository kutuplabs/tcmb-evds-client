// TCMB EVDS client: you bring your own EVDS key. Nothing is stored or proxied.
export const DEFAULT_BASE = 'https://evds3.tcmb.gov.tr/igmevdsms-dis/';

/** Accepts Date or YYYY-MM-DD or DD-MM-YYYY; returns DD-MM-YYYY as EVDS expects. */
export function toEvdsDate(v) {
  if (v instanceof Date) {
    const p = (n) => String(n).padStart(2, '0');
    return `${p(v.getUTCDate())}-${p(v.getUTCMonth() + 1)}-${v.getUTCFullYear()}`;
  }
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  if (/^\d{2}-\d{2}-\d{4}$/.test(s)) return s;
  throw new Error(`Unrecognised date: ${s} (use YYYY-MM-DD)`);
}

export function buildUrl({ series, startDate, endDate, frequency, aggregation, formulas, base = DEFAULT_BASE }) {
  const list = Array.isArray(series) ? series : String(series || '').split(/[-,]/).filter(Boolean);
  if (!list.length) throw new Error('At least one series code is required, e.g. TP.DK.USD.A');
  const q = [`series=${list.join('-')}`, `startDate=${toEvdsDate(startDate)}`, `endDate=${toEvdsDate(endDate)}`, 'type=json'];
  if (frequency) q.push(`frequency=${frequency}`);
  if (aggregation) q.push(`aggregationTypes=${aggregation}`);
  if (formulas) q.push(`formulas=${formulas}`);
  return `${base}${q.join('&')}`;
}

/** Fetches observations. Throws on missing key, HTTP errors and empty results (never returns silently empty). */
export async function fetchSeries(opts, { key, fetchImpl = fetch } = {}) {
  if (!key) throw new Error('EVDS key missing: set EVDS_KEY (get one free in your EVDS profile).');
  const url = buildUrl(opts);
  const r = await fetchImpl(url, { headers: { key, Accept: 'application/json' } });
  if (r.status === 401 || r.status === 403) throw new Error(`EVDS rejected the key (HTTP ${r.status}).`);
  if (!r.ok) throw new Error(`EVDS HTTP ${r.status}`);
  let body;
  try { body = await r.json(); } catch { throw new Error('EVDS did not return JSON (key invalid or service changed).'); }
  const items = body?.items;
  if (!Array.isArray(items) || !items.length) throw new Error('EVDS returned no observations for this query.');
  return items.map(({ UNIXTIME, ...row }) => {
    const out = { date: row.Tarih };
    for (const [k, v] of Object.entries(row)) {
      if (k === 'Tarih') continue;
      const n = v === null || v === '' ? null : Number(v);
      out[k] = n !== null && Number.isFinite(n) ? n : v;
    }
    return out;
  });
}

export const ATTRIBUTION = 'Source: Central Bank of the Republic of Türkiye (TCMB) EVDS. Not an official TCMB publication.';
