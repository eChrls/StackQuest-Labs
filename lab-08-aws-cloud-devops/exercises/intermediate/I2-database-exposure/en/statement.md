# The database does not pass the audit

The plan declares a container registry and a PostgreSQL database in private subnets. An auditor says the database does not follow that design.

## Expected behaviour

- The database has no public address and lives in private subnets of two availability zones.
- Only the application can connect to PostgreSQL, on port 5432.
- The registry keeps immutable, scanned images.
- Credentials are sensitive inputs, never written in the code.

## Rules

- No AWS account is needed and you never run `apply`.
- Keep the network layout the design describes.

## What you can use here

In `infra/`, run `terraform init -backend=false` once and then `terraform validate` or `terraform fmt -check`. `terraform plan` needs real AWS credentials, so the tests use `terraform test` with a mock provider and check the resources it would create.

## Done when

- The exercise tests are green.
- You can trace the path from the VPC to the database and say who can open a connection.
