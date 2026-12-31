# Build the electricity billing tool

A housing association reads the electricity meters of its tenants remotely and bills them with a spreadsheet that nobody trusts. Write the command-line program that replaces it.

## The contract

```sh
python main.py READINGS.csv TARIFF.json [--meter ID]
```

It prints a JSON report on standard output. `sample-readings.csv` and `sample-tariff.json` are there to try it.

**Readings** are a CSV file with the header `meter_id,timestamp,kwh_total`. Each line is the value of the meter's register (a total that only grows) at a moment such as `2027-03-01T08:00:00Z`.

**Tariff**:

```json
{"currency": "EUR", "peak": "0.25", "offpeak": "0.12", "standing_charge_per_day": "0.40"}
```

**Report**:

```json
{"currency": "EUR", "invoices": [
  {"meter_id": "HOME-1", "from": "2027-03-01T07:00:00Z", "to": "2027-03-02T06:00:00Z", "days": 2,
   "peak_kwh": "8.750", "offpeak_kwh": "2.850", "anomalies": 0,
   "energy_cost": "2.53", "standing_charge": "0.80", "total": "3.33"}]}
```

## The rules

- The energy used between two consecutive readings of a meter is the difference of the register. Lines may come in any order.
- The whole interval has the rate of the moment it **starts**: peak from Monday to Friday, from 08:00 up to 20:00 (20:00 not included); off-peak otherwise.
- `days` counts the calendar days from the date of `from` to the date of `to`, both included.
- `energy_cost` is peak kWh × peak price + off-peak kWh × off-peak price; `standing_charge` is days × price. Each is rounded to the cent, halves up, and `total` is their sum. Money has two decimals and kWh three, all as texts.
- Invoices are sorted by `meter_id`. A meter with fewer than two good readings has no invoice.
- Two lines with the same meter and moment: the one further down the file is the correction and wins.
- A wrong line (not three columns, no meter, a bad moment, or a value that is not a number of zero or more) is skipped, and standard error says `line N: ...` with its line number (the header is line 1). Blank lines are ignored.
- If the register goes down (a meter was replaced), that interval is not billed and counts one in `anomalies`. The next interval starts from the new value.
- `--meter ID` bills only that meter.

**Exit codes**: `0` success, even with skipped lines; `1` a file that cannot be read, a wrong tariff or an unknown `--meter`; `2` wrong arguments. On failure there is a message on standard error, no traceback and nothing on standard output.

## Working

- Press **Test** as often as you like. The tests in `tests/` only run `python main.py`, so organise the code as you like. Their files are numbered in the order it is natural to build.

## It is solved when

- All tests are green.
- You can explain how you handle money and why.
