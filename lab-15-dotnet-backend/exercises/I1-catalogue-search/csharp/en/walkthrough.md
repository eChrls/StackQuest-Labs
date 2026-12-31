# Guide: the catalogue search

## What you are being asked

Two classic problems of Entity Framework in one place: a query **evaluated in memory** and an **N+1**.

## Diagnosis

1. `All()` returns `IEnumerable<Book>`, and `ToList()` loads every book of the library.
2. For each one, a query for its author. Only then the text is compared, in C#.
3. `Skip` and `Take` work on the list in memory.
4. For each book of the page, another query for the holds.

With 3,000 books, one search is more than 3,000 statements.

## Step 1: Let the database filter and page

The repository returns `IQueryable<Book>`: a description of a query, not its result. The filter uses `ILike`, with `%`, `_` and `\` escaped so that the reader's text is only text. The total comes from `CountAsync` and the page from `OrderBy`, `Skip` and `Take`, all translated to SQL.

The tests that count queries still fail: there are two more per book shown.

## Step 2: Ask for exactly what the answer needs

`Select` builds the `BookResponse` inside the query. Entity Framework writes the join with the authors and a subquery for the count of holds. A page is now two statements: the total and the rows. A projection is not tracked, so it needs no `AsNoTracking`.

## Common mistakes

- Adding `Include(b => b.Author)` but leaving the filter after `ToList()` or `AsEnumerable()`: one query, and still the whole table.
- `ILike` without escaping: searching `%` returns the whole catalogue.
- `Skip` and `Take` without a stable order: a book can appear in two pages. Order by title **and** id.
- `Include(b => b.Holds)` only to count them: it loads every hold.

## Alternatives

- `b.Title.ToLower().Contains(text.ToLower())` is portable and escapes on its own, but it cannot use an ordinary index.
- A trigram index (`pg_trgm`) makes `ILIKE '%text%'` use an index; a plain B-tree cannot.
- `AsSplitQuery()` avoids the explosion of rows when you load two collections at once.

## Follow-up questions

- **`IQueryable` or `IEnumerable` from a repository?** `IQueryable` lets the caller finish the query, and also lets it write one that cannot be translated. Many teams keep it inside the data layer and return results.
- **When does a LINQ query run?** When it is enumerated: `ToListAsync`, `CountAsync`, `foreach`. Not when it is written.
- **What is wrong with `Skip` for page 10,000?** The database still reads and throws away the earlier rows. Keyset pagination (`WHERE (title, id) > …`) does not.
