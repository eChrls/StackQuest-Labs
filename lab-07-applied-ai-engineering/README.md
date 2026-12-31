# Lab 07: applied AI engineering

A small résumé extraction and question answering service: Python, FastAPI, Pydantic and pytest. It
runs **offline**: the model is a deterministic function behind a provider interface, so there is no
API key, no GPU and no network access.

## Play in the browser

The recommended way is [StackQuest Web](../README.md): each exercise opens a ready editor with
progressive hints and a step-by-step solution.

| Exercise | Level | Topic |
|---|---|---|
| E1 | Easy | Structured output |
| E2 | Easy | Extraction quality |
| E3 | Easy | Evaluation metric |
| I1 | Intermediate | Grounded answers and citations |
| I2 | Intermediate | Safe text-to-SQL |
| I3 | Intermediate | Prompt injection and permissions |

Each exercise has its own test file in `tests/`, and it fails until the exercise is solved.

## Work locally with Docker

From the repository root:

```bash
docker compose -f lab-07-applied-ai-engineering/compose.yml up --build api
```

The API answers at `http://localhost:18087` (`/health`, `/extract`, `/search`, `/tool/check`).

```bash
docker compose -f lab-07-applied-ai-engineering/compose.yml --profile test run --rm tests
```

`app/`, `tests/` and `data/` are mounted, so edits reach the tests without rebuilding. To debug, open
this folder in VS Code and choose **Dev Containers: Reopen in Container**.

## How it fits together

Request model → `ResumeExtractor` → provider → Pydantic `Resume`. Retrieval, the text-to-SQL tool and
the tool permissions live in `app/retrieval.py`, `app/tools.py` and `app/safety.py`. The evaluation
ground truth is in `data/eval.json`.
