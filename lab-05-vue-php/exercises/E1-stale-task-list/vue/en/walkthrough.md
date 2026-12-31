# Guide: a completed task stays on the list

## What you are being asked

The data is right and the screen is not. What counts is finding out at which point the chain breaks: request, state, derived value or DOM. If you start by adding a page reload, you will make the symptom disappear without knowing why.

## Diagnosis

1. The Network tab shows `POST /api/tasks/1/complete` with status 200. After reloading, the task is gone. The server does its part.
2. After the answer, `task.status` is already `'DONE'`. The handler does its part too.
3. The list comes from `open`, a `computed` that filters `tasks`. With a breakpoint inside the filter you can see that it does not run again after completing the task.
4. `tasks` is a `shallowRef`. Vue only watches the assignment to `tasks.value`, not the objects inside. Changing a property of a task notifies nobody.

It works when a task is added because `load()` assigns a whole new list. That difference is the best clue: both actions change the data, but only one replaces it.

## Step 1: Replace the list instead of changing the task

`tasks.value = tasks.value.map(...)` creates a new list in which only the completed task changes. The assignment triggers the `shallowRef`, the `computed` runs again and Vue removes the row.

It is still after the `await`, so if the server rejects the request the list does not change and the error is shown.

## Common mistakes

- **Removing the task before the server answers**, without restoring it. If the request is rejected, the task disappears although it is still open.
- **Reloading the page.** It loses what the user was typing and hides the cause.
- **Creating a new list without assigning it.** `tasks.value.map(...)` on its own changes nothing: the result has to be stored.
- **Hiding the row from the DOM** by hand. The next update of Vue brings it back.

## Alternatives

- Changing `shallowRef` to `ref`: Vue then watches every task and the original line works. It is a single word and valid. With thousands of rows it costs more, and that is usually the reason for choosing `shallowRef`.
- Calling `triggerRef(tasks)` after the change: it works, but every future change has to remember it.
- Calling `load()` again: the server is the only source of truth and changes made by other people also arrive, at the cost of one more request.

## Follow-up questions

- **When would you use `shallowRef`?** With large lists or objects from other libraries that are always replaced as a whole. Then watching each property is wasted work.
- **How does this compare with React?** It is the same rule as with `useState`: a changed object with the same reference does not trigger a new render.
- **How would you stop someone from completing a task twice?** Disabling the button while the request is in progress, and making the operation idempotent on the server, because the button does not protect against retries.
- **What would you do to update the screen before the answer arrives?** Change the list first, keep the previous one and restore it if the request fails.
