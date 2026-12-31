# Guide: a high priority request does not close

## What you are being asked

To check what the server really does, and not what the screen claims.

## Diagnosis

1. The answer of `POST /api/support-requests/{id}/close` is 200 with `"status": "OPEN"`.
2. The page shows `Closed` for any successful answer: it never reads the status.
3. In `SupportRequestService.close`, the status only changes when the priority is not `HIGH`.

## Step 1: Close whatever the priority

The condition goes away. The entity is managed inside the transaction, so changing it is enough: JPA writes it when the transaction commits.

## Common mistakes

- **Returning `CLOSED` in the answer without changing the entity.** The client is told something false.
- **Inverting the condition.** High priority requests close and the rest stop closing.
- **Fixing it in the page.** The data stays wrong for every other client.

## Alternatives

- A `close()` method in the entity keeps the rule next to the data, and gives a place for later checks.
- If urgent requests really needed an approval, the endpoint should answer with an error, not with 200.

## Follow-up questions

- **Why is there no `save` call?** The entity is attached to the persistence context: dirty checking writes it on commit.
- **What would happen without `@Transactional`?** The repository call would end its own transaction and the entity would be detached: the change would be lost.
- **What should the page check?** The status of the answer, not only that the request succeeded.
