# The catalogue does not meet the brief

**Terra & Co.** has a product catalogue with grid and list views, category filters, search and price sorting. The client has tried it and sent back a list.

## What the client says

- "I choose the list view, reload the page and I am back in the grid."
- "I cannot open the details of a product with the keyboard, and my screen reader does not know whether they are open."
- "When a search finds nothing, the page is just empty."
- "Search engines do not understand that this is a list of products, and a shared link has no title or summary."

## What should happen

- The chosen view (grid or list) is kept after a reload, for as long as the browser session lasts.
- Each card opens and closes its details on its own, with the mouse, `Enter` or `Space`. The control says whether it is open (`aria-expanded`).
- When nothing matches, the page says `No products found` and screen readers are told.
- The page has a canonical link, `og:title` and `og:description`.
- It publishes one Schema.org `ItemList` in JSON-LD that matches the products on screen, in the same order, also after filtering or sorting. Each entry is a `ListItem` with its `position` (from 1) and an `item` of type `Product` with its `name`.

## Rules

- Filtering, search and sorting already work: they must keep working.
- You may hand-write the behaviour. Do not add dependencies: the session has no internet access.
- Do not change the CMS service or the tests.

## How to investigate

1. Press **View app**. Try the whole page using only `Tab`, `Enter` and `Space`.
2. Search for something that does not exist, and change the view and reload.
3. Press **Test** and read what each failure expected.

## It is solved when

- The tests of the exercise are green.
- You can explain where each piece of state lives and why.
