# Structured output

A service sends résumé text to a model and returns a typed `Resume` (`name`, `skills`,
`experience`, `education`). Some requests crash because the model does not always answer in the
shape we asked for.

## Expected behaviour

| The model answers | The service returns |
|---|---|
| `"skills": "Python"` | `["Python"]` |
| `"skills": null` | `[]` |
| A correct list | The same list |
| No `name`, or `skills` as an object or number | A validation error |

The same rules apply to `experience` and `education`.

## Working on it

The **Test** button runs the tests of this exercise. In the terminal use
`/opt/venv-lab07/bin/python -m pytest`. Everything is offline: the "model" is a small deterministic
function, so you need no API key and no network.
