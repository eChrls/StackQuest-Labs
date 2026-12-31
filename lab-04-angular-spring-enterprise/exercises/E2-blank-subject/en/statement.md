# A request can be closed without a subject

Every close must say what was done, in the subject field. Reports are full of closes with an empty subject.

## What happens

Someone leaves the subject empty and presses `Close`. The request is sent and the page says `Closed`.

## What should happen

- With an empty subject nothing is sent.
- The user is told why, next to the form: a message announced to screen readers (`role="alert"`), or the field marked with `aria-invalid="true"`.
- A form that has not been used yet shows no errors.
- A valid form is sent as today.

## Rules

- Use the reactive form that is already there.
- Do not change the tests or the backend.

## How to investigate

1. Press **View app** and press `Close` with the subject empty.
2. Open the browser developer tools, **Network** tab, and see what was sent.
3. Press **Test** and read what was expected.

## It is solved when

- The tests of the exercise are green.
- In the app, an empty subject sends nothing and explains why.
- You can explain what a validator does and what it does not do.
