# Guide: merchant summary

## What you are being asked

To add a small feature to someone else's project **while respecting its style**. What counts is that the change is proportionate, that the rules are where they belong and that you cover the cases the statement hints at.

## Step 1: The whole path, from query to response

There are three pieces:

- **`MerchantSummaryResponse`**, a `record` with the four fields. It is the public contract, separate from the entity.
- **`MerchantSummaryService`**, which reads the payments once and calculates the three figures in a loop.
- **The controller method**, which only receives the identifier and delegates.

The service is a new class because the summary is a different responsibility from creating and listing payments. Adding it to `PaymentService` would also be acceptable in a project this small.

A merchant without payments gives zero without special handling: it is the initial value.

## Step 2: Tell "no payments" apart from "does not exist"

So far, a made-up merchant also answers with zeros. Whoever mistypes the identifier will think the merchant sells nothing.

First check that it exists. If it does not, throw `ResourceNotFoundException`, which the project already turns into a 404.

## Step 3: A test of your own for the rules

The test that came with the exercise goes through everything, database included. This one tests only the rules with mocked repositories: it takes milliseconds and, if it fails, it points at the service.

It uses amounts of 0.10 and 0.20 on purpose: with `double` they would add up to 0.30000000000000004.

## Common mistakes

- Returning the `Merchant` entity with extra fields.
- Running three separate queries: payments can arrive between one and the next and the figures would not match.
- Answering 200 with zeros for a merchant that does not exist.
- Building a generic reporting system for a single query.

## Alternatives

Let PostgreSQL add up with `COUNT` and `SUM`. With many payments that is the right choice, and it is exactly exercise A1. Starting simple and measuring afterwards is a good answer in an interview.

## Follow-up questions

- **What happens with a merchant that has a million payments?** All of them are loaded into memory to return three numbers. It is the weak point of this version.
- **What if there are several currencies?** They cannot be added together: the summary would have one total per currency.
- **What does the extra query to check the merchant cost?** One lookup by primary key, which is cheap. It could be done only when there are no payments, but always checking first is easier to read.
