# The flagship product page is half done

This is the page of the best-selling lamp of **Terra & Co.** It shows the right data, but it cannot go live: it has to work for everyone and look right in search results.

## What the client says

- "There are four photos and I only ever see the first one large."
- "I use the keyboard. I cannot choose a finish."
- "The specifications take up half the page. Show them only when asked."
- "The search result of this page says `Product` and nothing else."

## What should happen

**Gallery.** Every thumbnail can be chosen with the mouse or the keyboard and becomes the main picture. The chosen one is announced as selected (`aria-pressed` or `aria-current`).

**Finishes.** They behave as a radio group: each has its name, one is chosen from the start, the arrow keys move the choice and the price follows it.

**Specifications.** A `Specifications` disclosure, closed at first, that opens and closes.

**Search and sharing**, all taken from the product on screen:

- Title with the product name, meta description (the short description) and canonical link.
- `og:title`, `og:description` and `og:image` (an absolute address).
- One `Product` in JSON-LD with `name`, `image` and an `offers` of type `Offer`: numeric `price` of the chosen finish, `priceCurrency` and the Schema.org `availability` that matches the stock (`in_stock`, `low_stock` or `out_of_stock`).
- One `BreadcrumbList` with the same entries as the visible breadcrumbs, each with `position` and `name`.

## Rules

- Keep the premium, restrained look. Focus must be visible.
- Do not add dependencies: the session has no internet access.
- Do not change the CMS service or the tests.

## How to investigate

1. Press **View app** and use the page with the keyboard only.
2. Open the browser developer tools: the accessibility tree shows what each control is.
3. Press **Test** and read what each failure expected.

## It is solved when

- The tests of the exercise are green.
- You can say which parts the browser gives you and which you wrote.
