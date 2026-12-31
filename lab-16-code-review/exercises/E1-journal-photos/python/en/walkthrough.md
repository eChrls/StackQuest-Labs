# Guide: photos in the garden journal

## How to read this change

Start with the description, not with the code. It has three rules that can be checked: up to 10 photos, everybody sees everything, and only the author changes it. Then follow the data from outside: the name of the file, the body and the identifiers. Tests come last, with one question: which of those rules would break without any of them failing?

Six problems, from the most to the least serious. The first two block the merge.

## Step 1: The client chooses where the file is written

`filename` comes from the client and becomes part of the path. `Path` does not remove `..`: with `filename=../../journal.db` the photo is written over the database. The check of the first three bytes does not help, because the attacker sends a file that starts like a JPEG.

It also fails without bad intentions: two photos called `IMG_0001.jpg` in the same entry share one file, and the second replaces the first.

**Impact.** Any member can overwrite every file that the API can write, starting with the data of the whole garden.

The name is only a label. The file gets a name of our own:

```python
def path_of(entry_id: int, photo_id: int) -> Path:
    return PHOTO_DIR / str(entry_id) / f"{photo_id}.jpg"
```

## Step 2: Any member can delete the photos of the others

`add_photo` and `delete_entry` compare the author with the member. `delete_photo` asks for a member, but only to know that the token is valid: `member` is never used.

**Impact.** With consecutive identifiers, a loop from 1 to 5000 deletes every photo of the garden, and there is no copy.

```python
entry = db.execute("SELECT member_id FROM entries WHERE id = ?", (photo["entry_id"],)).fetchone()
if entry["member_id"] != member["id"]:
    raise HTTPException(403, "Only the author can delete the photos of an entry")
```

## Step 3: A photo that could not be saved is announced as saved

The row is already in the database when the file is written. If writing fails (full disk, permissions), the `except` leaves a line in the log and the client still receives `201` with an address.

**Impact.** The phone deletes its copy, the journal counts one photo more, and opening it gives an error. Nobody finds out until the photo is needed.

Without the `except`, and with the file written inside the transaction, an error undoes the row and reaches the client:

```python
with db:
    cursor = db.execute("INSERT INTO photos (entry_id, filename) VALUES (?, ?)", (entry_id, filename))
    target = path_of(entry_id, cursor.lastrowid)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(body)
```

## Step 4: The journal reads the whole table of photos once per entry

There is one more query for each entry. In SQLite that alone would be cheap, because there is no network. What makes it slow is that `photos.entry_id` has no index: a foreign key does not create one. Each count reads every photo of the garden.

**Impact.** 300 entries and 20,000 photos are six million rows to open one plot. It is fast on the day of the release and gets slower every week.

One query, and the index that it needs:

```sql
SELECT e.id, e.day, e.text, m.name AS author,
       (SELECT count(*) FROM photos p WHERE p.entry_id = e.id) AS photos
FROM entries e JOIN members m ON m.id = e.member_id
WHERE e.plot_id = ?;

CREATE INDEX IF NOT EXISTS photos_by_entry ON photos (entry_id);
```

## Step 5: An entry accepts eleven photos

`stored` is the number of photos **before** adding this one. With 10 stored, `10 > 10` is false and the eleventh goes in.

**Impact.** Small: one photo more than what was agreed. But the message of the error says 10, and somebody will spend an afternoon on it.

```python
if stored >= MAX_PHOTOS:
```

## Step 6: The tests only follow the good path

The four tests use one member, one photo and a normal name. The two rules of the description, the author and the limit, have no test. That is why everything is green with the five problems above inside.

**Impact.** Whoever touches this file next has no net, starting with whoever fixes these comments.

Ask for one test per rule:

```python
def test_only_the_author_deletes_the_photos_of_an_entry(client, entry_id):
    photo = upload(client, entry_id).json()
    assert client.delete(photo["url"], headers=BEN).status_code == 403
```

## Other fair comments

They are not on the list because they depend on what the team wants, but they are good questions:

- Deleting an entry deletes the rows of its photos (`ON DELETE CASCADE`) and leaves the files on the disk.
- Two uploads at the same moment can both count 9 and leave 11. With one phone per member it is unlikely; if the limit mattered, it would have to be counted inside the transaction.

## How to say it

A useful comment has what happens, an example and a way out: "With `filename=../../journal.db` this writes over the database. Could we name the file with the id and keep this only as a label?" It talks about the code and not about Marta, and says whether it blocks the merge.

## Follow-up questions

- **Would you approve this pull request?** No: request changes. The first two problems put the data of every member at risk. The rest can be fixed in the same round, because they are small.
- **How would you check the first problem without attacking the server?** With a test that sends `../../outside.jpg` and looks for the file outside its folder. It stays as a regression test.
- **Marta answers that the mobile app never sends such a name. What do you say?** That the API does not only receive requests from the app: anybody with a token can write one by hand. What comes from outside is checked on the server.
- **Is it enough to remove `..` from the name?** No. There are absolute paths, other separators and two photos with the same name. Not using the name at all closes them all.
