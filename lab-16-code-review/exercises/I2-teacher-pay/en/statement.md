# Review: teachers' pay at the music school

A music school keeps its lessons in PostgreSQL 17. Until now, the office worked out the payroll with a spreadsheet. Irene has written a migration and two queries to replace it, and asks you to review them. The first payroll with them goes out this month.

## Monthly payroll from the database

> *Irene wants to merge 5 files*
>
> - **Migration `002`**: each lesson has the rate that its teacher had that day, and whether it is already paid. The new table `pay_adjustments` has the extras and discounts of a lesson. A lesson can have several.
> - **`monthly_pay.sql`**: the payroll of a month. The bank needs **one row per active teacher, with zero if there is nothing to pay**. A teacher is paid per lesson, with one student or with a group of eight.
> - **`close_month.sql`**: marks the lessons of the month as paid once the transfers are done.
>
> The database has 90,000 lessons since 2015. I will run the migration on Sunday, with the school closed, together with the new version of the desk application, which already sends the rate of each lesson. Teachers who leave are settled by hand on their last day.
>
> All tests pass.

## What to do

- Read the change in **Changes**. The rest of the project is in **Project**, with the change applied.
- Comment on each line where you see a problem: what happens, to whom, and how serious it is.
- Something is missing? Comment where it should be.
- Not everything that looks odd is wrong. Comments on code that is right count against you.
- Press **Send review** when you would stand behind it.

To run the tests of the project, open a terminal in **Project**: `python -m pytest -p no:cacheprovider`.
