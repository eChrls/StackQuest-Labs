# Build a room booking service

A small office has three meeting rooms and a shared calendar that people overwrite. Build the HTTP service that replaces it. The folder is almost empty: the design is yours.

## The contract

`npm start` starts the service, listening on the port in the `PORT` environment variable. Bodies and answers are JSON. Keeping the data in memory is enough.

Rooms and capacity: `atlas` 4, `borealis` 8, `cosmos` 20.

| Request | Answer |
|---|---|
| `POST /bookings` | `201` with the booking and its `id` |
| `GET /bookings/{id}` | `200` with the booking, `404` if there is none |
| `GET /bookings?room=atlas&date=2027-03-01` | `200` with the list of that room and day, earliest first |
| `DELETE /bookings/{id}` | `204`, or `404` if there is none |
| `GET /rooms/{room}/availability?date=2027-03-01` | `200` with `{"room", "date", "free": [{"start": "08:00", "end": "09:00"}]}`; `404` for an unknown room |

A booking has these fields, and the answer returns them as they were sent:

```json
{ "room": "atlas", "title": "Planning", "attendees": 3,
  "start": "2027-03-01T09:00:00Z", "end": "2027-03-01T10:00:00Z" }
```

## The rules

- All fields are required. `title` is a text that is not blank; `attendees` is a whole number from 1 to the capacity of the room.
- Times are UTC, written as above, on a quarter hour (`:00`, `:15`, `:30`, `:45`).
- A booking ends after it starts, on the same day, lasts at most 4 hours and fits between 08:00 and 20:00.
- Two bookings of a room cannot overlap (`409`). One may start when another ends.
- A wrong request (body, or a missing or wrong `room` or `date`) answers `400`.
- Every `400`, `404` and `409` answers `{"error": "a message"}`.
- Free slots are the gaps of the day from 08:00 to 20:00, in order, without empty ones.

## Working

- Press **Test** as often as you like. The tests in `tests/` only use the service over HTTP, so any structure is fine. Their files are numbered in the order it is natural to build.
- `npm run dev` restarts the service when you save; try it with `curl`.
- Express, Zod and TypeScript are installed.

## It is solved when

- All tests are green.
- Someone else can read your code and find the rules quickly.
- You can say what would change with two copies of the service running.
