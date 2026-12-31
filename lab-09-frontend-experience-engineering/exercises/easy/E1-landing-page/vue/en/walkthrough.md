# Guide: the landing page is not ready to ship

## What you are being asked

Four complaints, four different causes. Take them one at a time and check each in the browser: the structure for assistive technology, the layout on small screens, what a sighted or keyboard user can perceive, and what a crawler reads.

## Diagnosis

1. The accessibility tree shows generic boxes: no banner, navigation, main or footer. The picture has no alternative text.
2. At 375 px the page scrolls sideways. Several blocks are fixed at 960 px and the benefits are four columns of 220 px.
3. A first rule removes every outline, and the button is light grey on light grey.
4. The title is `Home` and there are no meta tags. The real content arrives later, from `/api/home`.

## Step 1: Give the page its landmarks

`header`, `nav` with an `aria-label`, `main` and `footer` let a screen reader user jump straight to a part of the page. The heading levels follow the structure: one `h1`, then `h2` for the sections and the footer columns. The picture gets an `alt` that says what it shows. The quote becomes a `figure` with its `blockquote` and its author.

## Step 2: Let the layout shrink

`max-width` keeps the laptop design and lets every block become narrower. `flex-wrap` moves the menu and the hero text to a new line when they do not fit, and `repeat(auto-fit, minmax(200px, 1fr))` chooses the number of columns without media queries.

## Step 3: Make it visible and easy to hit

Removing `outline: none` brings back the focus ring, and `:focus-visible` styles it for keyboard users without showing it on mouse clicks. The greys become `#595959` (7 to 1 on white) and the button white on a darker terracotta. Links get a minimum size of 24 × 24 px.

## Step 4: Write the metadata from the content

A `watchEffect` reads the CMS data, so it runs again when the data arrives. It creates each meta tag once and then updates it. `og:image` needs an absolute address.

## Common mistakes

- **`overflow-x: hidden`.** The scrollbar disappears and the content is still cut off.
- **`alt=""`.** It tells the screen reader to skip the picture, as if it were decoration.
- **Styling focus only on the button.** The other links are still invisible to a keyboard user.
- **Writing the title and the tags in `index.html`.** They go out of date the day the content changes.

## Alternatives

- Media queries instead of `auto-fit`: more control over each size, more rules to maintain.
- A library for the head, such as `@unhead/vue`: useful with many pages, too much for one.
- Server-side rendering or prerendering: needed when the reader does not run JavaScript, which includes most social network previews.

## Follow-up questions

- **Would a social network see these tags?** Usually not: most preview crawlers do not run JavaScript. For that the tags have to be in the HTML that the server sends.
- **What can an automated accessibility scan not check?** Whether an alternative text is meaningful, whether the focus order makes sense and whether the page is understandable. It finds only part of the problems.
- **Why `:focus-visible` instead of `:focus`?** `:focus` also shows the ring after a mouse click, which is the reason many sites removed it altogether.
- **What would you do about the picture on a slow phone?** Serve smaller versions with `srcset`, and declare its size so the page does not jump when it loads.
