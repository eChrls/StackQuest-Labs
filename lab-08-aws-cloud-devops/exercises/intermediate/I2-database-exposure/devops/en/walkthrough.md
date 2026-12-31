# Guide: the database does not pass the audit

## What you are being asked

Whether you can tell apart the layers that isolate a database: subnet placement, public address and security group.

## Diagnosis

The subnets are private and the security group only admits the application, but `aws_db_instance.postgres` has `publicly_accessible = true`. That asks RDS to give the instance a public DNS address, which contradicts the rest of the design: a later change to a route table or a security rule would be enough to expose it.

## Step 1: No public address

Set `publicly_accessible = false`. The application resolves the private address and connects through the VPC.

## Common mistakes

- Adding `0.0.0.0/0` on 5432 to "make it connect".
- Removing `db_subnet_group_name`: RDS then uses the default VPC, whose subnets are public.
- Writing a password in the code to try it out.
- Running `apply` to check the syntax: it creates billable resources.

## Alternatives

Let RDS generate and rotate the password (`manage_master_user_password = true`) so that it is not in your variables or in the state file.

## Follow-up questions

- **Is a private subnet enough on its own?** It is one layer. Defence in depth keeps the subnet, the missing public address and the security group.
- **Where do sensitive variables end up?** `sensitive` hides them from the output, but the state file still holds them, so it must be encrypted and restricted.
- **How would a developer reach a private database?** Through a bastion, a VPN or an SSM port forwarding session, never by making it public.
