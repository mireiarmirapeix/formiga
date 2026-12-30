# Formiga data format

Formiga keeps everything in one UTF-8 JSON file (by default `formiga.json`). If you already track your savings in a
spreadsheet, convert it to this format and open the file from Settings → Data file → **Use existing file**.

## Minimal example

```json
{
  "version": 1,
  "baseCurrency": "EUR",
  "rates": { "EUR": 1, "GBP": 1.15 },
  "rateHistory": {
    "GBP": { "2026-01-31": 1.14, "2026-02-28": 1.15 }
  },
  "accounts": [
    { "id": "a1", "bank": "My Bank", "kind": "account", "name": "Current account", "currency": "EUR", "share": 1 },
    { "id": "a2", "bank": "Broker", "kind": "fund", "name": "MSCI 100", "currency": "EUR", "share": 1 },
    { "id": "a3", "bank": "UK Bank", "kind": "account", "name": "Joint savings", "currency": "GBP", "share": 0.5 }
  ],
  "entries": [
    { "id": "e1", "accountId": "a1", "date": "2026-01-31", "invested": 2500, "value": 2500 },
    { "id": "e2", "accountId": "a2", "date": "2026-01-31", "invested": 5000, "value": 5230.4 },
    { "id": "e3", "accountId": "a3", "date": "2026-01-31", "invested": 1000, "value": 1004.5 },
    { "id": "e4", "accountId": "a2", "date": "2026-02-28", "invested": 5300, "value": 5610 }
  ]
}
```

## Top level

| Field | Type | Required | Meaning |
|---|---|---|---|
| `version` | number | yes | Must be `1`. Any other value is rejected. |
| `baseCurrency` | string | yes | 3-letter code all totals are shown in, e.g. `"EUR"`. |
| `rates` | object | yes | Current exchange rates: `{ "GBP": 1.15 }` means 1 GBP = 1.15 in the base currency. Include the base currency as `1`. A currency missing here is treated as rate `1`. |
| `rateHistory` | object | no | Month-end rates per currency, see [Exchange rates](#exchange-rates). |
| `accounts` | array | yes | See below. |
| `entries` | array | yes | See below. |

An empty file is treated as a new, empty data set.

## Accounts

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Unique. Any string works (a UUID, or a slug like `"caixabank-msci"`). |
| `bank` | string | Used to group and filter accounts. Accounts with the same text share a bank. |
| `kind` | `"account"` \| `"fund"` \| `"deposit"` \| `"shares"` | How the account is labelled. All kinds are calculated the same way. |
| `name` | string | Display name, e.g. `"MSCI 100"`. Shown as `bank · name`. |
| `currency` | string | 3-letter code of the account's own currency. |
| `share` | number | Fraction of the account that counts as yours: `1` for sole accounts, `0.5` for joint ones. Any value from 0 to 1 works. |

## Entries

One entry is a snapshot of one account on one date.

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Unique. |
| `accountId` | string | The `id` of an account. |
| `date` | string | ISO date, `YYYY-MM-DD`. Month-end dates are a good convention, but any day works. |
| `invested` | number | Total money you have put in so far (cumulative, not just this month), in the account's currency. |
| `value` | number | What the account is worth on that date, in the account's currency. |

Rules for the numbers:

- Use plain JSON numbers with a dot as decimal separator (`1234.5`, not `"1.234,50 €"`). Negatives are allowed.
- Enter the **full account** amounts. For a joint account, enter what the account holds in total and set `share` to `0.5`; Formiga applies the share itself.
- Gain is never stored. It is `value − invested`.
- In the app you can type any two of invested, current value and gain; the app stores `invested` and `value`.

## How entries are interpreted

- **Carry-forward:** between two entries of an account, the account keeps the values of its latest entry. Before its first entry it counts as 0. Accounts do not need entries on the same dates.
- **Closing an account:** add an entry with `invested: 0` and `value: 0`. Without it, the last values carry forward forever. A closure counts as money withdrawn, not as lost returns.
- **Reopening:** just add a new non-zero entry later.
- **Missing months:** they are filled by carry-forward. For accounts where invested and value are always equal (a current account), set both to the balance.
- **One entry per account per date.** If there are duplicates, avoid relying on which one wins.

## Exchange rates

All totals are converted to `baseCurrency`. A rate is the value of 1 unit of the currency in the base currency.

- `rates` holds the **current** rate. It is the one you edit in Settings, and it is used for dates after the last `rateHistory` date.
- `rateHistory` (optional) is `{ "GBP": { "2026-01-31": 1.14, ... } }`. For an entry date, the app uses the latest rate on or before that date. Before the first history date it uses the first rate. This keeps old months converted at the rates of their time.
- `rateHistory` can only be set by editing the file; Settings only edits `rates`.
- Changing the base currency in Settings does **not** convert existing rates. Re-enter them relative to the new base currency.
- Differences caused by rate moves are shown separately as "exchange rates" in the overview, so they are not counted as savings or returns.

## What Formiga can handle

- Any number of banks, accounts, funds, deposits and share holdings, with filters by bank and account.
- **Joint accounts:** only your share counts, in totals, charts and statistics.
- **Several currencies:** each account has its own currency, converted to the base currency with a current rate or monthly rate history.
- Entries logged at any cadence (monthly, quarterly, irregular); accounts may have different dates.
- Accounts that open and close over time, including closures entered as 0/0.
- Negative gains and negative invested amounts (withdrawals).
- Period filters (3, 6, 12, 24 months, all time) with money saved, investment returns and total change; plus the change since the previous log.
- Editing and deleting past entries, and syncing the file through Google Drive or Dropbox.

Not handled: transactions or expenses (planned as a separate tab), per-account rates that differ by account, and splitting an account's currency.

## Converting a spreadsheet

Spreadsheets are usually wide (one column per month). Formiga needs one row per account per month. Once you have that as a CSV:

```csv
bank,kind,account,currency,joint,date,invested,value
My Bank,account,Current account,EUR,false,2026-01-31,2500,2500
Broker,fund,MSCI 100,EUR,false,2026-01-31,5000,5230.4
UK Bank,account,Joint savings,GBP,true,2026-01-31,1000,1004.5
```

this script builds the file (adjust the rates):

```python
import csv
import json
import uuid

accounts, entries = {}, []
with open("savings.csv", newline="", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        key = (row["bank"], row["account"])
        if key not in accounts:
            accounts[key] = {
                "id": str(uuid.uuid4()),
                "bank": row["bank"],
                "kind": row["kind"],
                "name": row["account"],
                "currency": row["currency"],
                "share": 0.5 if row["joint"].lower() == "true" else 1,
            }
        entries.append({
            "id": str(uuid.uuid4()),
            "accountId": accounts[key]["id"],
            "date": row["date"],
            "invested": float(row["invested"]),
            "value": float(row["value"]),
        })

data = {
    "version": 1,
    "baseCurrency": "EUR",
    "rates": {"EUR": 1, "GBP": 1.15},
    "accounts": list(accounts.values()),
    "entries": entries,
}
with open("formiga.json", "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)
```

Checklist before importing:

1. Amounts are numbers (no currency symbols, dot decimals).
2. Every currency used by an account appears in `rates`.
3. Accounts that were closed have a final `0` / `0` entry.
4. Joint accounts hold the full account amount, with `share` set.
5. `version` is `1`.
