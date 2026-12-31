# Guide: prompt injection and permissions

## What happens

The permission check reads the document and obeys it. Untrusted data is treated as policy.

## Step 1: Decide without the document

Blocking that exact sentence would only move the attack to another wording, and it would punish an
analyst who reads a hostile document. The parameter stays so that callers do not change.

## Follow-up questions

- **Can a filter detect prompt injection?** It can raise an alert, but it cannot be the control: there
  are endless ways to phrase it.
- **How do you limit damage if the model is fooled?** Least privilege per user, confirmation for
  dangerous actions and no tool that the task does not need.
- **Where does the user identity come from?** From the authenticated session, never from the request
  text or the model. The demo endpoint takes it as a parameter, which would not be acceptable.
