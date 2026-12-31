# A completed task stays on the list

The support team works from **Task desk**, a list with the open tasks of each customer. Since the last release they complain that they complete the same task two or three times.

## What happens

Someone presses `Complete` on a task. Nothing changes on the screen: the task is still there, with its button, and there is no error. After reloading the page, the task is gone.

## What should happen

- When the server confirms, the completed task leaves the list without reloading the page.
- The other tasks stay as they were.
- If the server rejects it, the task stays on the list and the error is shown, as today.

## Rules

- One press sends one completion request.
- Do not reload the page.
- Do not change the PHP service, the API or the tests.

## How to investigate

1. Press **View app**, complete a task and then use the reload button of the view.
2. Open the browser developer tools, **Network** tab, and check what the server answers.
3. Press **Test** and read what was expected and what was on the page.

## It is solved when

- The tests of the exercise are green.
- In the app, a completed task disappears at once.
- You can explain why the screen did not change even though the data did.
