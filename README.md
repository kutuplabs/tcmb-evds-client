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

- EVDS dates an exchange rate by the day it takes effect: the USD rate announced on Friday 11 December is the 14 December row.
- EVDS returns at most 1000 rows per request and does not say when it cuts older ones. This client keeps asking until your whole date range is read.
- Daily and weekly dates are `DD-MM-YYYY`, monthly `2026-9`, yearly `2025`. `--frequency 5` gives monthly values, `8` yearly (averages for exchange rates).
- Daily and monthly series in one query come back monthly, the daily one averaged. Ask for them separately to keep daily rows.
- Consumer prices: `TP.TUKFIY2025.GENEL` (2025=100) is the current index. The older `TP.FG.J0` (2003=100) ends in January 2026.
- Lira values before 2005 are in old lira: USD is 1342100 on 31 December 2004 and 1.3363 on 3 January 2005.

## Install

```bash
npm install github:kutuplabs/tcmb-evds-client
```

## Use from code

```js
import { fetchSeries } from 'tcmb-evds-client';
const rows = await fetchSeries({ series: ['TP.DK.USD.A'], startDate: '2026-12-01', endDate: '2026-12-19' }, { key: process.env.EVDS_KEY });
```

Fails loudly: missing/rejected key, unknown series codes, HTTP errors and empty results throw instead of returning nothing.

Data source: Central Bank of the Republic of Türkiye (TCMB) EVDS. This is an unofficial client and not a TCMB publication.
Free to use; follow the EVDS terms of use (attribution required, no resale of the data).

MIT, Kutup Labs.
