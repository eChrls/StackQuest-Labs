# Guide: the incident nobody could investigate

## What you are being asked

Whether you can check an observability chain end to end instead of trusting that it exists.

## Diagnosis

The probe calls `/status`, but the application only serves `/health` and `/config`, so it always gets `404`: the probe was red with a healthy service, and an alert that is always on gets ignored. Retention is `0`, so there is no history to read afterwards. The metric filter and the alarm are correct.

## Step 1: Probe the real health endpoint

`health_path` becomes `/health`. Always check a probe against a running service: a `404` is easy to see with `curl`.

## Step 2: Keep the logs

`log_retention_days` becomes `14`. CloudWatch only accepts certain values, and more retention costs more: choose it from how long an incident takes to be noticed and reviewed.

## Common mistakes

- Adding a `/status` route that always answers `200` without checking what the probe is for.
- Counting every non-200 response, so that a mistyped URL raises the alarm.
- Silencing request logs to save money.
- Treating missing data as breaching: a quiet night becomes an incident.

## Alternatives

Publish the metric from the application (EMF format or an SDK) instead of deriving it from logs, and alarm on the error rate rather than on a fixed count, so that it works at any traffic level.

## Follow-up questions

- **What would you alarm on besides errors?** Latency, traffic and saturation: with errors they are the four golden signals.
- **Why does structured logging matter here?** A filter can compare `$.status` as a number. With free text you depend on fragile pattern matching.
- **What does `treat_missing_data: notBreaching` do?** Periods with no log events count as healthy.
