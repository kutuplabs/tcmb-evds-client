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

/** Series codes from an array or a "A, B" string, without the spaces people type after a comma. */
const seriesList = (series) => (Array.isArray(series) ? series : String(series || '').split(/[-,]/)).map((s) => String(s).trim()).filter(Boolean);

export function buildUrl({ series, startDate, endDate, frequency, aggregation, formulas, base = DEFAULT_BASE }) {
  const list = seriesList(series);
  if (!list.length) throw new Error('At least one series code is required, e.g. TP.DK.USD.A');
  const q = [`series=${list.join('-')}`, `startDate=${toEvdsDate(startDate)}`, `endDate=${toEvdsDate(endDate)}`, 'type=json'];
  if (frequency) q.push(`frequency=${frequency}`);
  if (aggregation) q.push(`aggregationTypes=${aggregation}`);
  if (formulas) q.push(`formulas=${formulas}`);
  return `${base}${q.join('&')}`;
}

/** EVDS returns at most this many rows, keeps the newest ones and does not report the cut. */
export const PAGE_LIMIT = 1000;

/**
 * Fetches observations, oldest first. Throws on missing key, HTTP errors and empty results (never returns silently empty).
 * Long ranges are read in several requests. Each older page ends on the first date already read; that row is kept from
 * the newer page, because an older page can end inside a week and return a partial weekly value.
 */
export async function fetchSeries(opts, { key, fetchImpl = fetch } = {}) {
  if (!key) throw new Error('EVDS key missing: set EVDS_KEY (get one free in your EVDS profile).');
  let page = await fetchPage(opts, key, fetchImpl);
  if (!page.length) throw new Error('EVDS returned no observations for this query.');
  let rows = page;
  const seen = new Set(rows.map((r) => r.date));
  while (page.length >= PAGE_LIMIT) {
    const first = rows[0].date;
    if (!/^\d{2}-\d{2}-\d{4}$/.test(first)) throw new Error(`EVDS cut the result at ${PAGE_LIMIT} rows: ask for a shorter date range.`);
    page = await fetchPage({ ...opts, endDate: first }, key, fetchImpl);
    const older = page.filter((r) => !seen.has(r.date));
    if (!older.length) break;
    for (const r of older) seen.add(r.date);
    rows = [...older, ...rows];
  }
  // EVDS answers 200 and leaves out a code it does not know when another code in the query is valid.
  // A known series without data in the range still gets its column, filled with null.
  const columns = Object.keys(rows[0]);
  const unknown = seriesList(opts.series).filter((code) => { const c = code.replaceAll('.', '_'); return !columns.some((k) => k === c || k.startsWith(`${c}-`)); });
  if (unknown.length) throw new Error(`EVDS does not know this series: ${unknown.join(', ')} (codes are upper case, e.g. TP.DK.USD.A).`);
  return rows;
}

async function fetchPage(opts, key, fetchImpl) {
  const url = buildUrl(opts);
  const r = await fetchImpl(url, { headers: { key, Accept: 'application/json' } });
  if (r.status === 401 || r.status === 403) throw new Error(`EVDS rejected the key (HTTP ${r.status}).`);
  if (r.status === 400) throw new Error('EVDS rejected the query (HTTP 400): check the series codes (upper case) and the dates.');
  if (!r.ok) throw new Error(`EVDS HTTP ${r.status}`);
  let body;
  try { body = await r.json(); } catch { throw new Error('EVDS did not return JSON (key invalid or service changed).'); }
  return (Array.isArray(body?.items) ? body.items : []).map(({ UNIXTIME, ...row }) => {
    const out = { date: String(row.Tarih) };
    for (const [k, v] of Object.entries(row)) {
      if (k === 'Tarih') continue;
      const n = v === null || v === '' || v === 'ND' ? null : Number(v);
      out[k] = n !== null && Number.isFinite(n) ? n : n === null ? null : v;
    }
    return out;
  });
}

export const ATTRIBUTION = 'Source: Central Bank of the Republic of Türkiye (TCMB) EVDS. Not an official TCMB publication.';
