# Extraction quality

Recruiters complain that some profiles list skills the person never mentioned. The ground truth
in `data/eval.json` says which skills each résumé contains.

## Expected behaviour

- The extracted skills match the ground truth for every case.
- A skill is reported only when the text names it, whoever the person is.
- Skills that are named keep being reported.

## Working on it

The **Test** button runs the tests of this exercise. In the terminal use
`/opt/venv-lab07/bin/python -m pytest`. Everything is offline: the "model" is a small deterministic
function, so you need no API key and no network.
