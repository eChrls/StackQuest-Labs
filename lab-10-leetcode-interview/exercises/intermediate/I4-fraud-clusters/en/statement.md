# Fraud clusters

The anti-fraud system draws payments on a grid: `1` is suspicious and `0` is clean. Suspicious ones that touch each other usually come from the same attack, so the team wants to know **how many distinct clusters there are**.

Implement the function and return the number of clusters.

## Example

```text
1 1 0 0
1 1 0 0
0 0 1 0
0 0 0 1
```

Result: `3`. The block of four is one cluster, and the other two cells only touch diagonally.

## Rules

- Two cells are connected if they touch horizontally or vertically, never diagonally.
- A cluster can have any shape, and a single cell is also a cluster.
- An empty grid has `0` clusters.

## Solved when

- All the exercise tests are green.
- Each cell is processed a fixed number of times: **O(rows × columns)**.
- You can explain when you mark a cell as visited and why at that moment.
