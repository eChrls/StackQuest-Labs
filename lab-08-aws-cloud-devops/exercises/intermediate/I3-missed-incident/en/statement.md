# The incident nobody could investigate

The service returned errors for an afternoon. The monitoring configuration did not help: the health probe was reporting trouble long before and after it, and when someone went to read the logs there was nothing left.

## Expected behaviour

- The health probe is healthy when the service is.
- Logs are kept long enough to investigate: two weeks at least.
- Server errors (status 500 or higher) are counted from the structured logs, and the alarm watches that count.
- Every request is still logged with its method, path and status.

## What you can use here

`observability.json` describes the probe, the log group, the metric filter and the alarm that would be created in CloudWatch. Nothing is deployed: the tests start the application, call it as the probe would and apply the filter to log events. You can do the same with `python app/main.py` and `curl` (stop the server with Ctrl+C).

## Done when

- The exercise tests are green.
- You can follow one failed request from the log line to the alarm.
