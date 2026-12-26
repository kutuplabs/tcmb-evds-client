# tcmb-evds-client

<img src="https://github.com/kutuplabs.png?size=96" width="48" alt="Kutup Labs"> **By Kutup Labs** · free and open source

Tiny, zero-dependency Node client and CLI for the Central Bank of Türkiye (TCMB) EVDS data service.
**You bring your own free EVDS key** (EVDS profile page). The key is sent only to evds3.tcmb.gov.tr and never stored.

```bash
EVDS_KEY=your_key npx github:kutuplabs/tcmb-evds-client --series TP.DK.USD.A --from 2026-12-14 --to 2026-12-15
```

## Sample output

```json
[
  { "date": "14-12-2026", "TP_DK_USD_A": 51.0188 },
  { "date": "15-12-2026", "TP_DK_USD_A": 51.1383 }
]
```

Weekends and holidays come back as `null`, exactly as EVDS reports them. Add `--csv` for CSV.

## Install

```bash
npm install github:kutuplabs/tcmb-evds-client
```

## Use from code

```js
import { fetchSeries } from 'tcmb-evds-client';
const rows = await fetchSeries({ series: ['TP.DK.USD.A'], startDate: '2026-12-01', endDate: '2026-12-19' }, { key: process.env.EVDS_KEY });
```

Fails loudly: missing/rejected key, HTTP errors and empty results throw instead of returning nothing.

Data source: Central Bank of the Republic of Türkiye (TCMB) EVDS. This is an unofficial client and not a TCMB publication.
Free to use; follow the EVDS terms of use (attribution required, no resale of the data).

MIT, Kutup Labs.
