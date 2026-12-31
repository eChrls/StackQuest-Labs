# Guide: the flagship product page is half done

## What you are being asked

Three widgets that look fine and cannot be used by everyone, plus the data that search engines read. For each widget, first ask whether HTML already has it.

## Diagnosis

1. `mainImage` is always `images[0]`, and the thumbnails are plain images.
2. The finishes are `span` elements with a click handler: no focus, no role, no checked state. The price logic behind them already works.
3. The specifications are a list that is always open.
4. The title is static, and there are no meta tags, canonical link or JSON-LD.

## Step 1: Make every photo reachable

An `activeImage` index drives the main picture. Each thumbnail is a `button` with `aria-pressed`, so the keyboard and the selected state come with it.

## Step 2: Turn the finishes into radios

A `fieldset` with a `legend` and one `input type="radio"` per finish. The browser provides one tab stop, the arrow keys and the checked state. The inputs are hidden with `opacity`, not `display: none`, so they stay focusable, and the label draws the swatch with its checked and focus rings.

## Step 3: Use the native disclosure

`details` and `summary` give a closed-by-default section that opens with `Enter` or `Space`, with no script and no dependency.

## Step 4: Describe the page to machines

A `watchEffect` reads the product, its category and the current price, so the metadata follows all three. Each element is created once and updated afterwards. The stock value is mapped to its Schema.org address, and the breadcrumb list repeats the visible one.

## Common mistakes

- **`role="radio"` on buttons without arrow keys.** The role promises a behaviour that is not there.
- **`display: none` on the radios.** They leave the tab order and the accessibility tree.
- **Writing the JSON-LD once.** It keeps the old price after another finish is chosen.
- **A fixed `InStock`.** Search results would offer a product that cannot be bought.

## Alternatives

- Buttons with `role="radiogroup"`: valid if you implement the roving `tabindex` and the arrow keys yourself.
- A carousel library such as `embla-carousel-vue`: worth it for swipe and momentum on touch screens, not for four thumbnails.
- `@unhead/vue` for the head, and server-side rendering so that crawlers without JavaScript see it.

## Follow-up questions

- **When would you add a gallery library?** When the need is hard to get right by hand, such as swipe, zoom or virtualised lists, and after checking its accessibility, size and maintenance.
- **Why must structured data match the visible page?** Search engines treat a difference as misleading and may stop showing rich results.
- **What happens to this page without JavaScript?** It is empty. Server-side rendering or prerendering would be the next step.
- **The "Add to cart" button does nothing. What would you need to make it real?** A cart state, a request that is safe to repeat and feedback that a screen reader also hears.
