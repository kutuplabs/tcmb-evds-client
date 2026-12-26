import test from 'node:test';
import assert from 'node:assert/strict';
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
test('fails loudly', async () => {
  const o = { series: 'X', startDate: '2026-12-01', endDate: '2026-12-02' };
  await assert.rejects(fetchSeries(o, {}), /key missing/);
  await assert.rejects(fetchSeries(o, { key: 'K', fetchImpl: ok({}, 403) }), /rejected the key/);
  await assert.rejects(fetchSeries(o, { key: 'K', fetchImpl: ok({ items: [] }) }), /no observations/);
});
