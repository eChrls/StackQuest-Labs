# Guide: a request can be closed without a subject

## What you are being asked

To make the form respect its own validation, and to say so to the user.

## Diagnosis

1. The Network tab shows a `POST` with `"subject": ""`.
2. `Validators.required` is set, so `form.invalid` is true at that moment.
3. `submit` never looks at it.

## Step 1: Do not send an invalid form

`submit` returns early and marks every control as touched, so that the errors can be shown.

## Step 2: Say what is wrong

The field gets `aria-invalid` and a message with `role="alert"` appears. Both depend on `touched`, so an untouched form stays clean.

## Common mistakes

- **Disabling the button while the form is invalid.** Nothing is sent, but the user does not know why the button is dead.
- **Relying on the HTML `required` attribute.** Angular turns native validation off on reactive forms.
- **Showing the error from the start.** A form that has just opened is not a mistake of the user.

## Alternatives

- `Validators.pattern(/\S/)` also rejects a subject made only of spaces, which `required` accepts.
- `aria-describedby` pointing at the message ties the two together for screen readers.

## Follow-up questions

- **Is validating in the browser enough?** No. It helps the user; the server has to check again.
- **What is the difference between `touched` and `dirty`?** `touched`: the user left the field or submitted. `dirty`: the value changed.
- **How would you test the message?** By its role and text, as a user finds it, not by a CSS class.
