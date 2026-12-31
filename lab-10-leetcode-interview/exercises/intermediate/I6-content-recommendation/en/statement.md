# Content recommendation

A video platform wants to order its catalogue for each person: **first the categories they care most about, then the rest**.

Implement `getRecommendations`. It receives four lists, parallel in pairs:

- the categories the person has already watched and the relevance of each one;
- the available titles and the category of each one.

Return a single list with the titles in order.

## Example

| Watched category | Relevance |
|---|---|
| Backend | 300 |
| Music | 120 |

| Title | Docker | Jazz | API | Yoga | Piano | Running |
|---|---|---|---|---|---|---|
| Category | Backend | Music | Backend | Fitness | Music | Health |

Result: `API, Docker, Jazz, Piano, Yoga, Running`.

## Rules

- Watched categories go first, from highest to lowest relevance.
- Unwatched ones go after, in alphabetical order.
- Within each category, titles are in alphabetical order.
- There can be 200,000 categories and 200,000 titles. Relevances are not repeated.

## Solved when

- All the exercise tests are green, including the one with 200,000 elements.
- You do not search the watched categories list over and over.
- You can explain the cost of each sort.
