# Lab 11 — SQL

Six SQL tickets on PostgreSQL 17, about a small online shop: orders, payments and refunds.

## Play in the browser

Run [StackQuest Web](../README.md#play-in-the-browser) and pick an exercise of Lab 11. You edit a
`.sql` file, and **Test** runs it against a real database.

| Ticket | Level | Practises |
|---|---|---|
| E1 Customer balances | Easy | Outer joins, fan-out, NULL |
| E2 Monthly sales | Easy | Aggregation, periods without data |
| I1 Best sellers by category | Intermediate | Window functions, ties |
| I2 Duplicate payments | Intermediate | Finding and deleting duplicates, unique constraints |
| A1 Slow order history | Advanced | Indexes and query plans |
| A2 The refund queue | Advanced | Row locks, `SKIP LOCKED` |

## Layout

| Path | Content |
|---|---|
| `schema/schema.sql` | The tables, shared by all tickets |
| `schema/seed.sql` | Deterministic sample data used by `run.py` |
| `schema/volume.sql` | 300,000 orders for A1 |
| `queries/` | The files you edit |
| `tests/` | One file per ticket, with small data sets for ties, NULL, missing rows and empty periods |

In the exercise terminal, `python run.py queries/<file>.sql` runs a file on the sample data.

A1 checks the work done (pages read), never the time, so it gives the same answer on any computer.
