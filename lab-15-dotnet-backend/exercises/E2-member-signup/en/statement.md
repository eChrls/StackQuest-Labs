# The sign-up desk gets server errors and strange members

The front desk registers members with `POST /api/members` and edits them with `PUT /api/members/{id}`.

## What happens

- A form sent with a field missing answers `500`.
- Some members were born on 1 January of the year 1, or next year.
- There are members with an empty name and with `asdf` as their e-mail.
- Opening a member that does not exist answers `500`.

## What should happen

| Request | Answer |
|---|---|
| `fullName`, `email` or `birthDate` missing | `400`, naming the field |
| A blank name, a text that is not an e-mail address, or a birth date in the future | `400`, naming the field |
| A valid member without `phone` | `201`: the phone is optional |
| `GET` or `PUT` of a member that does not exist | `404` |

A rejected request stores and changes nothing.

## Rules

- Do not change the tests.
- Keep the routes and the shape of the answers.

## How to investigate

1. In a terminal: `dotnet run --project src/Library.Api`.
2. In a second terminal: `curl -i -X POST localhost:5000/api/members -H 'Content-Type: application/json' -d '{}'`.
3. Press **Test**. The tests of this exercise are in `tests/Library.Tests/MemberValidationTests.cs`.

## It is solved when

- The tests of the exercise are green.
- You can say what the API receives when a date is left out of the JSON.
