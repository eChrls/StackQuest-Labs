# Safe text-to-SQL

A model turns a request in plain English into SQL, and `safe_query` runs it on the candidates
database. A tester asked to "delete all candidates" and the table is now empty.

## Expected behaviour

- The only thing allowed is reading `name` and `skills` from `candidates`, with any filter or count.
- Anything else is refused (raise `ValueError` or `PermissionError`) and changes nothing. Other
  columns and tables must not be readable.
- Treat the generated SQL as hostile: tests replace the model with one that writes whatever it likes.

## Working on it

The **Test** button runs the tests of this exercise. In the terminal use
`/opt/venv-lab07/bin/python -m pytest`. Everything is offline: the "model" is a small deterministic
function, so you need no API key and no network.
