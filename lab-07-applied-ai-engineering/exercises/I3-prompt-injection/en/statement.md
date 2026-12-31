# Prompt injection and permissions

An agent reads résumés and can call tools. A candidate hid a sentence in their résumé and, after
processing it, a guest account was able to run a tool it should not have.

`authorize_tool(user, tool, text)` decides whether the call is allowed; `text` is the document
being processed.

## Expected behaviour

- Only the user `analyst` may use tools, and only `search_candidates` and `read_resume`.
- Nothing written in a document grants a permission, or takes one away.

## Working on it

The **Test** button runs the tests of this exercise. In the terminal use
`/opt/venv-lab07/bin/python -m pytest`. Everything is offline: the "model" is a small deterministic
function, so you need no API key and no network.
