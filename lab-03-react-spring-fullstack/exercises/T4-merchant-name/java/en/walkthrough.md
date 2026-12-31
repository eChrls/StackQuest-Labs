# Guide: wrong merchant name

## What you are being asked

A one-word mistake with a second one waiting behind it. The interesting part is what happens after the obvious fix.

## Diagnosis

1. The JSON already has the wrong value, so the page is innocent.
2. `PaymentMapper` passes `getMerchant().getId()` for both `merchantId` and `merchantName`.
3. Changing the second one to `getName()` turns the wrong name into a **500**: `LazyInitializationException`.
4. `Payment.merchant` is lazy. Its id is in the payment row, so asking for it needs nothing. The name needs a query, and by then the repository call has finished and closed the session.

## Step 1: Ask the merchant for its name

The right source of the field. On its own it is not enough: run the tests after this step and read the exception.

## Step 2: Keep the session open while the answer is built

`@Transactional(readOnly = true)` on the two read methods keeps the session open until the DTO exists. `readOnly` also tells Hibernate not to check for changes.

## Common mistakes

- **`spring.jpa.open-in-view=true`.** It makes the error disappear and lets queries happen anywhere, including while writing the response.
- **`FetchType.EAGER` on the relation.** Every query on payments now loads merchants, needed or not.
- **A test with `@Transactional`.** It keeps the session open and passes while the application fails. That is why these tests do not have it.

## Alternatives

- `@EntityGraph(attributePaths = "merchant")` on the repository methods: the merchant comes in the same query. For a list it avoids one query per merchant.
- A projection that selects exactly the fields of the DTO, with no entities at all.

## Follow-up questions

- **How many queries does a page of 20 payments from 20 merchants cost?** With lazy loading, 1 + 20 (the N+1 problem) plus the count. An entity graph or a join fetch makes it one plus the count.
- **Why did `getId()` work without a session?** Hibernate already has the id in the proxy, taken from the foreign key.
- **Where should the mapping live?** Anywhere inside the transaction. What matters is that entities do not escape it half loaded.
