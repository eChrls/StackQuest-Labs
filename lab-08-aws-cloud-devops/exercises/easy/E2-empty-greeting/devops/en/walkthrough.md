# Guide: the greeting is empty

## What you are being asked

Whether you can follow a configuration value from the response back to the deployment, and choose where it belongs.

## Diagnosis

`app/main.py` answers with `os.getenv("APP_GREETING", "")`. The empty default hides the problem: nothing fails, the value is just blank. The `api` service in `compose.yml` never sets the variable.

On a real stack, `docker compose config` shows what Compose would pass, and `docker compose exec api env` shows what the container actually has.

## Step 1: Give the service its variable

Add `APP_GREETING` under `environment` in `compose.yml`. The same image can then run in another environment with another value.

## Common mistakes

- Writing the text as the default in the code: every environment gets it, and a missing configuration goes unnoticed.
- Baking it into the image with `ENV`: changing it means a new build.
- Exporting it in your shell. Compose does not pass host variables to a container unless the file asks for them.

## Alternatives

`env_file` keeps the values of each environment in its own file. `APP_GREETING: ${APP_GREETING:-hello from lab08}` lets the host override it while keeping a default in the deployment.

## Follow-up questions

- **Which wins, `ENV` in the image or `environment` in Compose?** Compose. The image only provides defaults.
- **Would you put a database password here?** No. Use the platform's secret store (AWS Secrets Manager, SSM Parameter Store, Docker secrets) and keep it out of the repository.
- **How would you notice a missing variable earlier?** Read required settings at startup and exit with a clear message instead of using an empty default.
