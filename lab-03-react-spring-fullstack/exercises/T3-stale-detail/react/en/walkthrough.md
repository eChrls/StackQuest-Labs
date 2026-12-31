# Guide: the screen keeps the old status

## What you are being asked

The server has the truth and the page shows two stale copies of it: the selected payment and the list. Both have to be refreshed, and only when the change was accepted.

## Diagnosis

1. After the click there is one `PATCH` and nothing else.
2. `changeStatus` writes `selected.status=next` and calls `setSelected(selected)`. React sees the same object and skips the render.
3. The list comes from `usePayments`, which keeps its own objects. Editing `selected` never reaches them.

## Step 1: Give React the payment the server now has

After the `PATCH` succeeds, read the payment again and store the result. It is a new object, so the panel repaints, and it includes anything else the server changed.

## Step 2: Make the list read its page again

The effect of `usePayments` depends on merchant, status and page. A `version` number added to those dependencies gives the component a way to say "the data changed".

## Common mistakes

- **`setSelected({...selected})` after editing it.** The panel updates and the list stays wrong, and the original object was still mutated.
- **Changing the screen before the server answers** and not undoing it when it rejects: the user sees a capture that never happened.
- **`window.location.reload()`.** It loses the selected merchant, the filter and the page.

## Alternatives

- Build the new objects locally (`setSelected({ ...selected, status: next })` and a `map` over the list). No extra requests, but the client now has to know everything the server changes.
- A data library such as TanStack Query: after a mutation you invalidate the queries and it reads them again.

## Follow-up questions

- **Why must state not be mutated?** React and its memoised components compare references; a mutation is invisible to them.
- **Local update or read again?** Read again when the server can change more than you sent, or when correctness matters more than one request.
- **What if the user selects another payment while this is running?** The late answer would replace the new selection. Ignore it if the selected id changed, or cancel the request.
