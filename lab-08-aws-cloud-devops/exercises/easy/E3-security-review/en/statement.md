# The security review rejected the plan

The infrastructure is ready to be reviewed, and the security team has sent it back: the application can be reached by more clients than it should.

## Expected behaviour

- Only clients inside the lab08 VPC can reach the application, on port 8080.
- The application keeps its outbound access.
- The configuration stays valid and formatted.

## Rules

- No AWS account is needed and you never run `apply`.
- Do not open other ports.

## What you can use here

`terraform` is in the terminal and its provider is already installed. In `infra/`, run `terraform init -backend=false` once and then `terraform validate` or `terraform fmt -check`. `terraform plan` needs real AWS credentials, so the tests use `terraform test` with a mock provider and check the resources it would create.

## Done when

- The exercise tests are green.
- You can say who could connect before your change and who can now.
