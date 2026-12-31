# Guide: safe text-to-sql

## What happens

Whatever the model writes is executed and committed with full rights. The request is user input,
so the SQL is user input too.

## Step 1: Accept only queries

This stops the obvious damage and the commit is gone. It is not enough: `SELECT token FROM secrets`
passes. Text checks cannot know what a statement touches.

## Step 2: Let SQLite enforce the permissions

The database parses the statement, so it knows exactly which tables and columns it needs, including
subqueries and unions. It is an allow-list: anything not listed is denied. `execute` already
refuses more than one statement.

## Follow-up questions

- **What is the equivalent in PostgreSQL?** A role with `SELECT` on a view only, a read-only
  transaction, row-level security and a statement timeout.
- **Is an expensive query still possible?** Yes. Add limits on rows and time.
- **Why not ask the model to write only safe SQL?** A prompt is a request, not a permission. Users can
  talk the model out of it.
