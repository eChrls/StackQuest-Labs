# Evaluation metric

The dashboard that compares extraction prompts shows excellent recall, even for a prompt that
misses half of the skills.

`score(predicted, expected)` returns `precision`, `recall` and `f1`.

## Expected behaviour

- Precision: how much of what was predicted is right.
- Recall: how much of what was expected was found.
- When there is nothing to divide by, the value is `0.0`.

## Working on it

The **Test** button runs the tests of this exercise. In the terminal use
`/opt/venv-lab07/bin/python -m pytest`. Everything is offline: the "model" is a small deterministic
function, so you need no API key and no network.
