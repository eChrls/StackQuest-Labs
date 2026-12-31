# Review: sign-ups for the food bank shifts

A food bank organises its volunteers with a small API: Node.js 24, Express 5, TypeScript and PostgreSQL. Two copies of it run behind a gateway, which checks who calls and sends `x-volunteer-id` and `x-role`. Oriol has opened this pull request, and you are the only reviewer today.

## Volunteers sign up for shifts, and get a reminder

> *Oriol wants to merge 6 files*
>
> Until now, coordinators kept the list of each shift on paper.
>
> - `POST /shifts/{id}/signups` signs me up. A shift never has more volunteers than its `capacity`: the vans have a fixed number of seats. Repeating the request changes nothing.
> - `GET /shifts` now says how many places are taken, and accepts `?sort=place` or `?sort=starts_at`.
> - `PATCH /shifts/{id}` lets a coordinator change the place or the capacity. With capacity `0` nobody else can sign up: this is how a shift is closed.
> - `POST /reminders` writes to the volunteers of the next shifts, once per shift. A scheduled job calls it every hour and raises an alarm if the answer is not `200` or `shifts` is lower than expected.
>
> We already have 40,000 sign-ups on paper, from the last three years. I will import them after the release.
>
> Tests and type check are green.

## What to do

- Read the change in **Changes**. The rest of the project is in **Project**, with the change applied.
- Comment on each line where you see a problem: what happens, to whom, and how serious it is.
- Something is missing? Comment where it should be.
- Not everything that looks odd is wrong. Comments on code that is right count against you.
- Press **Send review** when you would stand behind it.

To run the tests of the project, open a terminal in **Project**: `npx vitest run`.
