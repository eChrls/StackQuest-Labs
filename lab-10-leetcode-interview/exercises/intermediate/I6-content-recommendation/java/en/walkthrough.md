# Guide: content recommendation

## What you are being asked

This is a data organisation exercise. There is no hidden algorithm: it assesses whether you choose the right structures before you start sorting.

## Step 1: Turn the parallel lists into maps

Two parallel lists are awkward: to know a category's relevance you have to search for its position. With 200,000 categories and 200,000 titles that would be up to 40 billion comparisons.

Two `Map`s solve it:

- `relevance`: from category to relevance;
- `titlesByCategory`: from category to its titles.

For now, the categories are walked in alphabetical order. The titles already come out grouped and ordered within their category, but what interests the person still has to go first.

## Step 2: Order the categories by interest

Only the order of the categories changes, and it is now decided on two levels:

1. Descending relevance. Unwatched ones get a `0`, and because the minimum relevance is 1, they always end up behind.
2. Alphabetical order, which only comes into play when neither has been watched, because relevances are not repeated.

The cost is **O(w + v + c log c + v log v)**, with w watched categories, v titles and c available categories.

## Common mistakes

- Using `indexOf` or `contains` on the watched categories list.
- Calling `reversed()` at the end of the chain: it also reverses the alphabetical order.
- Subtracting relevances to compare: with large numbers it can overflow. `Integer.compare` does not have that problem.

## Alternatives

The whole catalogue can be sorted with a single comparator of relevance, category and title. It is less code, but compares more data at each step and mixes the three rules in one place.

## Follow-up questions

- **What if two categories have the same relevance?** With this comparator the tie is broken alphabetically, so the result is still stable.
- **What if relevance could be 0 or negative?** The default `0` would no longer work: you would have to check first whether the category is watched.
- **What if only 20 titles are shown?** There is no need to sort every group: reaching the first 20 is enough.
