import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildUrl, fetchSeries, toEvdsDate } from '../lib/evds.mjs';

const ok = (body, status = 200) => async () => ({ ok: status < 400, status, json: async () => body });

test('date formats', () => {
  assert.equal(toEvdsDate('2026-12-01'), '01-12-2026');
  assert.equal(toEvdsDate('01-12-2026'), '01-12-2026');
  assert.equal(toEvdsDate(new Date(Date.UTC(2026, 11, 5))), '05-12-2026');
  assert.throws(() => toEvdsDate('1 Dec'));
});
test('url', () => {
  assert.equal(buildUrl({ series: ['TP.DK.USD.A', 'TP.DK.EUR.A'], startDate: '2026-12-01', endDate: '2026-12-19' }),
    'https://evds3.tcmb.gov.tr/igmevdsms-dis/series=TP.DK.USD.A-TP.DK.EUR.A&startDate=01-12-2026&endDate=19-12-2026&type=json');
});
test('parses numbers, drops UNIXTIME, sends key header', async () => {
  let seen;
  const f = async (u, o) => { seen = o.headers; return ok({ totalCount: 2, items: [
    { Tarih: '01-12-2026', TP_DK_USD_A: '35.1234', UNIXTIME: { $numberLong: '1' } },
    { Tarih: '02-12-2026', TP_DK_USD_A: null, UNIXTIME: { $numberLong: '2' } }] })(); };
  const rows = await fetchSeries({ series: 'TP.DK.USD.A', startDate: '2026-12-01', endDate: '2026-12-02' }, { key: 'K', fetchImpl: f });
  assert.equal(seen.key, 'K');
  assert.deepEqual(rows, [{ date: '01-12-2026', TP_DK_USD_A: 35.1234 }, { date: '02-12-2026', TP_DK_USD_A: null }]);
});
test('reads past the 1000-row limit without gaps, repeats or partial rows', async () => {
  const day = (i) => toEvdsDate(new Date(Date.UTC(2020, 0, 1 + i)));
  const all = Array.from({ length: 2300 }, (_, i) => ({ Tarih: day(i), X: String(i) }));
  const ends = [];
  const f = async (u) => {
    const end = /endDate=([\d-]+)/.exec(u)[1];
    ends.push(end);
    const page = all.slice(0, all.findIndex((r) => r.Tarih === end) + 1).slice(-1000);
    // An older page can end inside a period: its last value is partial and must not win.
    return ok({ items: ends.length > 1 ? [...page.slice(0, -1), { ...page.at(-1), X: '-1' }] : page })();
  };
  const rows = await fetchSeries({ series: 'X', startDate: day(0), endDate: day(2299) }, { key: 'K', fetchImpl: f });
  assert.equal(ends.length, 3);
  assert.deepEqual(rows, all.map((r) => ({ date: r.Tarih, X: Number(r.X) })));
});
test('a full page of non-daily rows is an error, not a short answer', async () => {
  const items = Array.from({ length: 1000 }, (_, i) => ({ Tarih: `${1900 + Math.floor(i / 12)}-${(i % 12) + 1}`, X: '1' }));
  await assert.rejects(fetchSeries({ series: 'X', startDate: '1900-01-01', endDate: '2026-12-01' }, { key: 'K', fetchImpl: ok({ items }) }), /cut the result/);
});
test('yearly dates are strings', async () => {
  const rows = await fetchSeries({ series: 'X', startDate: '2024-01-01', endDate: '2024-12-31' }, { key: 'K', fetchImpl: ok({ items: [{ Tarih: 2024, X: '1' }] }) });
  assert.deepEqual(rows, [{ date: '2024', X: 1 }]);
});
test('fails loudly', async () => {
  const o = { series: 'X', startDate: '2026-12-01', endDate: '2026-12-02' };
  await assert.rejects(fetchSeries(o, {}), /key missing/);
  await assert.rejects(fetchSeries(o, { key: 'K', fetchImpl: ok({}, 403) }), /rejected the key/);
  await assert.rejects(fetchSeries(o, { key: 'K', fetchImpl: ok({}, 400) }), /check the series codes/);
  await assert.rejects(fetchSeries(o, { key: 'K', fetchImpl: ok({ items: [] }) }), /no observations/);
});
test('a code EVDS leaves out is an error, a known series without data is not', async () => {
  const o = { series: 'TP.A, TP.B', startDate: '2026-12-01', endDate: '2026-12-02' };
  const f = (row) => ({ key: 'K', fetchImpl: ok({ items: [{ Tarih: '01-12-2026', ...row }] }) });
  await assert.rejects(fetchSeries(o, f({ TP_A: '1' })), /does not know this series: TP\.B /);
  assert.deepEqual(await fetchSeries(o, f({ TP_A: '1', TP_B: null })), [{ date: '01-12-2026', TP_A: 1, TP_B: null }]);
  // Formula columns carry a suffix, and "ND" means no data.
  assert.deepEqual(await fetchSeries({ ...o, formulas: '1-1' }, f({ 'TP_A-1': 'ND', 'TP_B-1': '0.5' })), [{ date: '01-12-2026', 'TP_A-1': null, 'TP_B-1': 0.5 }]);
});
test('CLI: help and version need no key, a mistyped or missing option is named', () => {
  const run = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL('../bin/evds.mjs', import.meta.url)), ...a], { encoding: 'utf8', env: { ...process.env, EVDS_KEY: '' } });
  for (const a of ['--help', '-h']) { assert.equal(run(a).status, 0); assert.match(run(a).stdout, /^Usage:/); }
  assert.match(run('--version').stdout, /^\d+\.\d+\.\d+\n$/);
  assert.match(run('--serie', 'X').stderr, /unknown option --serie /);
  assert.match(run('--series', '--from', '2026-12-01').stderr, /--series needs a value/);
  assert.match(run('--series', 'X').stderr, /missing --from, --to/);
  assert.match(run('--series', 'X', '--from', '2026-12-01', '--to', '2026-12-02', '--csv').stderr, /key missing/);
});
