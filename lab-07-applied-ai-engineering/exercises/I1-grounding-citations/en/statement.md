# Grounded answers and citations

The assistant answers questions from company documents and cites the fragment it used
(`file#chunk`). Users report confident answers, with citations, to questions the documents say
nothing about.

## Expected behaviour

- A chunk is evidence only if it shares at least one word with the question.
- The answer and the citations come only from evidence.
- With no evidence the result is `{"answer": "I don't know", "citations": []}`.

The token overlap ranking stands in for an embedding search.

## Working on it

The **Test** button runs the tests of this exercise. In the terminal use
`/opt/venv-lab07/bin/python -m pytest`. Everything is offline: the "model" is a small deterministic
function, so you need no API key and no network.
