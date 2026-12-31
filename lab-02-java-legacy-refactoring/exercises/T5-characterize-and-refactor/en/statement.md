# Characterize and refactor

`LegacyPaymentProcessor` works, but nobody dares to touch it. The four earlier bugs (T1 to T4) are already fixed. Now it is time to be able to change it **without fear**.

## What you need to do

1. **Characterize.** Write in `CharacterizationTest` what the processor does today, even if it looks odd to you. There is a sample test and some helper methods.
2. **Refactor.** Simplify `LegacyPaymentProcessor` without changing anything it does.

## How it is checked

`RefactoringTest` looks at three things:

- **Your tests are useful.** It runs them against deliberately broken versions of the processor. At least one of your tests must fail on each.
- **The behaviour is the same.** It compares your version with the original in hundreds of cases: result, audit records, notifications and payment state.
- **The code is simpler.** `processPayment` has at most 25 lines with code, of up to 120 characters, and no unused private methods remain.

## Rules

- The constructor and `processPayment` keep their signature.
- Do not edit `RefactoringTest` or the `support` folder.
- If you find something that looks like a bug, write it down. Do not fix it in the same batch.
- Log messages are not part of the contract.

## How to start

Write the tests first, with the processor untouched. Then change one thing at a time and press **Test**.

## Solved when

- All the exercise tests are green.
- You can name some surprising behaviour that you have preserved.
