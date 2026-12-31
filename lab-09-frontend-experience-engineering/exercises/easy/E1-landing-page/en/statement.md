# The landing page is not ready to ship

**Terra & Co.** sells home goods. Their landing page shows the content of their CMS correctly, but they have rejected it.

## What the client says

- "On my phone I have to scroll sideways, and on a small laptop too."
- "Our audit tool complains about the contrast, and someone who navigates with the keyboard cannot tell where they are."
- "A screen reader user cannot jump to the menu or to the content, and the big picture is a mystery to them."
- "When we share the link there is no title, no summary and no picture."

## What should happen

- The page has a header with named navigation, a main area and a footer, and exactly one level-1 heading.
- Nothing is wider than the screen, from 375 px up to a desktop.
- It passes a WCAG 2.2 AA scan with no serious or critical problems.
- Every link shows where the keyboard is, and measures at least 24 × 24 px.
- The main picture has a description of what it shows.
- Title, meta description and the Open Graph tags `og:title`, `og:description` and `og:image` come from the CMS: the title includes the site name, both descriptions are the site description and the image is the site's share image.

## Rules

- Keep the content and the warm, simple look: one terracotta accent colour, no heavy shadows.
- No new dependencies.
- Do not change the CMS service or the tests.

## How to investigate

1. Press **View app**. Narrow the view, then walk through the page with the `Tab` key.
2. Open the browser developer tools: the accessibility tree and a phone-sized screen are both there.
3. Press **Test** and read what each failure names.

## It is solved when

- The tests of the exercise are green.
- You can explain what each change gives to the person who needs it.
