# Guide: the catalogue does not meet the brief

## What you are being asked

Four features around a page that already works. The thread between them is state: which state must outlive a reload, which has to be announced, and which has to be mirrored outside the template.

## Diagnosis

1. `view` is a signal that always starts as `'grid'`, and nothing stores it.
2. "Show details" is a `div` with a click handler. It is not in the tab order and has no state for assistive technology.
3. The `*ngFor` over `filteredProducts()` has no branch for an empty result.
4. There is no canonical link, no Open Graph tag and no JSON-LD.

## Step 1: Keep the view for the session

The signal reads its first value from `sessionStorage`, and `setView` writes it. `sessionStorage` lasts as long as the tab, which is what "for this session" means.

## Step 2: Use a button for the disclosure

A `button` can be focused and responds to `Enter` and `Space` for free. `aria-expanded` tells whether it is open and `aria-controls` which block it opens. The block stays in the page and is hidden, so the reference always points to something.

## Step 3: Announce the empty result

The `role="status"` element exists from the start and only its content changes. A live region that is inserted together with its text is often not announced.

## Step 4: Publish metadata and the product list

A small service owns what is outside the template: the canonical link, the meta tags and one JSON-LD script. An `effect` rewrites the list whenever `filteredProducts()` changes, so the data never disagrees with the screen.

## Common mistakes

- **`tabindex` and a key handler on the `div`.** You have to rebuild the role, `Enter` and `Space` that a button already has.
- **Keeping the view in a service or a `BehaviorSubject`.** It survives navigation, not a reload.
- **Building the `ItemList` once, after loading.** It lists twelve products while the screen shows three.
- **Appending a new script on every change.** The page ends with several lists that contradict each other.

## Alternatives

- `localStorage`: remembers the view between visits. Valid if that is what the client wants.
- Putting the view and the filters in the URL: the page can be shared as it is seen, and the back button works.
- Native `<details>` and `<summary>`: disclosure with no script, harder to style and to control from the component.
- `@angular/cdk` for focus and accessibility helpers: worth it for dialogs or menus, not for one button.

## Follow-up questions

- **Why not add a library for this?** A native button and two attributes cover it. A dependency brings size, updates and a style to override.
- **What is the difference between `computed` and `effect`?** `computed` derives a value and has no side effects. `effect` runs code when what it reads changes, for things outside the signal graph such as the DOM head or storage.
- **What changes with 10,000 products?** Filtering and paging on the server, or virtual scrolling, and structured data only for the current page.
- **Would search engines see this JSON-LD?** Google renders JavaScript and usually does; many other readers do not. Server-side rendering removes the doubt.
