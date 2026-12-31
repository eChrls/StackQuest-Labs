# Guide: a captured payment is not recognised

## What you are being asked

The difference between **identity** and **equality** in Java, and whether you can investigate a bug that only shows up with real data.

## Diagnosis

The debugger shows `currentStatus = "CAPTURED"` and yet `currentStatus == CAPTURED` gives `false`. With objects, `==` does not compare the text: it asks whether both variables point to the same object.

Why did it work in the hand-made tests? Java keeps a single copy of the strings written in the code. The `"CAPTURED"` in the test and the one in the constant are the same object, and `==` is right by chance. The one coming from PostgreSQL is created when the row is read: same content, different object.

## Step 1: Compare the content

Both comparisons become `CAPTURED.equals(currentStatus)`. With the constant first, a null status gives `false` instead of an exception. It is the same form the other conditions in the class already used.

**Both** have to change. If you fix only the second, payments with a reference are processed by another route and the merchant gets no notification. If you fix only the first, the ones without a reference are rejected.

## Common mistakes

- Changing only the line that throws the error.
- Calling `intern()` so that `==` works: it hides the problem.
- Blaming the data and adding `trim()` or `toUpperCase()` without having seen that they are needed.
- Removing the check: payments in unknown statuses would be processed.

## Alternatives

- **An `enum` for the status:** every value is unique, so `==` is correct and the compiler catches typos. It is the best option in the long run, but it touches the entity and its conversion, and does not fit in an urgent fix.

## Follow-up questions

- **How could you have caught it earlier?** With a test that reads from the database, or with the warning from tools such as SpotBugs or the editor itself.
- **Does the same happen with `Integer`?** Yes, and it is more deceptive: Java reuses the values from -128 to 127, so `==` seems to work with small numbers.
- **Why did the hand-made tests not catch it?** They used the same constant as the code, so both sides were the same object. Creating the status at run time in the test, as the database does, reveals the bug.
