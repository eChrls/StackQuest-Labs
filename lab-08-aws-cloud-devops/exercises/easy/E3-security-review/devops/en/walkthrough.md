# Guide: the security review rejected the plan

## What you are being asked

Whether you can read a security group, tell ingress from egress and apply least privilege.

## Diagnosis

The ingress rule of `aws_security_group.app` allows `0.0.0.0/0`: any address on the internet. The egress block has the same CIDR, but it means something else there: where the application may connect to.

## Step 1: Accept traffic only from the VPC

Replace the CIDR of the **ingress** rule with `aws_vpc.lab08.cidr_block`. If the VPC range changes, the rule follows it.

The egress rule stays: this exercise is about who can reach the application.

## Common mistakes

- Removing the ingress block: nothing can reach the application any more.
- Changing the egress rule too, and leaving the application unable to reach its database or AWS APIs.
- Writing two `/1` blocks instead of `0.0.0.0/0`: the same exposure with a different look.

## Alternatives

In a real deployment a load balancer sits in front, and the application's rule names the balancer's security group as its source (`security_groups = [...]`). That is narrower than the whole VPC.

## Follow-up questions

- **Are security groups stateful?** Yes. The response to an allowed connection goes back without an egress rule for it.
- **How do they differ from network ACLs?** ACLs apply to a subnet, are stateless and can deny; security groups apply to an interface and only allow.
- **How would you stop this from coming back?** A policy check in CI (tfsec, Checkov, or a `terraform test` assertion) that rejects public ingress.
