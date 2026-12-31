# Guide: the electricity billing tool

## What you are being asked

A data processor with the usual traps of real data: order, duplicates, broken lines, money and a clear interface for whoever runs it.

## How to plan it

Make the happy path work end to end first. Then the prices, then the bad data, then the command line. Each step below turns more tests green.

## Step 1: From readings to consumption

`billing/readings.py` returns the readings of each meter in time order and `billing/invoice.py` turns them into an invoice. Consumption comes from pairs of consecutive readings. Values are `Decimal` from the moment they are read.

## Step 2: Rates and money

The start of the interval decides the rate. `quantize` with `ROUND_HALF_UP` rounds to the cent: `Decimal`'s default is to round halves to even, and `float` cannot even represent `0.625 + 0.005` exactly. The energy is rounded once, after adding both rates.

## Step 3: Data that is not clean

`parse` accepts a line or says why not, and the loop reports it on standard error with `line_num`. `Decimal` accepts `"nan"` and `"inf"`, so they are checked. The dictionary keyed by moment makes the later line win. A negative difference is an anomaly.

## Step 4: A command for people

`argparse` handles the usage errors with code 2. Expected problems (`OSError`, `ValueError`) become a message and code 1. The tariff is checked before any work is done.

## Common mistakes

- `float` and `round()`: `round(0.625, 2)` gives `0.62`.
- Rounding each interval, then adding: cents appear from nowhere.
- Keeping the first of two duplicated lines.
- `except Exception` around everything: real bugs turn into "cannot read the file".
- Printing warnings on standard output, which breaks the JSON for whoever parses it.

## Alternatives

- A single file is fine at this size; `fractions.Fraction` or integers in thousandths also avoid floating point.
- `csv.DictReader` with a `dataclass` per reading; `pandas` would be a heavy dependency for this.
- For files larger than memory, require them sorted by meter and time, or load them into SQLite.

## Follow-up questions

- **How would you handle an interval that crosses 20:00?** The contract gives it to the start rate. Splitting it in proportion to time is more accurate but assumes a constant use; agree it with the business.
- **What about public holidays or daylight saving?** Holidays need a calendar as input. Peak hours are usually local time: convert from UTC with `zoneinfo` before deciding.
- **The file has 50 million lines. What changes?** Do not hold it in memory: sort externally or use a database, and process one meter at a time.
- **How would you prove a bill to a tenant?** Print the intervals behind it with their rate (a `--detail` option) and keep the input file that produced it.
