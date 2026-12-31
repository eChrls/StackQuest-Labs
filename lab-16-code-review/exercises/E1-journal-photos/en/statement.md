# Review: photos in the garden journal

You have just joined the team of a community garden. Its members write in a shared journal what they do in each plot. The API is a small FastAPI application with SQLite. Marta asks you to review her pull request before it goes live on Friday.

## Photos for the journal entries

> *Marta wants to merge 5 files*
>
> Members have asked to add photos to their entries.
>
> - `POST /entries/{id}/photos?filename=...` stores a JPEG. The body is the photo. An entry can have **up to 10**.
> - `GET /photos/{id}` returns a photo and `DELETE /photos/{id}` deletes it.
> - `GET /photos?plot=1&plot=2` is the gallery: my photos in the plots I choose.
> - The journal of a plot now says how many photos each entry has.
>
> As with the entries, **every member can see everything, and only the author can change it**. The proxy in front of the API already rejects bodies over 5 MB, and the mobile app sends the original name of the file.
>
> All tests pass, and I have tried it on my phone.

## What to do

- Read the change in **Changes**. The rest of the project is in **Project**, with the change applied.
- Comment on each line where you see a problem: what happens, to whom, and how serious it is.
- Something is missing? Comment where it should be.
- Not everything that looks odd is wrong. Comments on code that is right count against you.
- Press **Send review** when you would stand behind it.

To run the tests of the project, open a terminal in **Project**: `python -m pytest -p no:cacheprovider`.
