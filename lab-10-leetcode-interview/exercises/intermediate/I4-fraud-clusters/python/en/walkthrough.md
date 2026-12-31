# Guide: fraud clusters

## What you are being asked

This is the classic *number of islands*. It assesses whether you see a **graph** in a grid: the cells are nodes and the ones that touch are connected. Counting clusters is counting connected components.

## Step 1: Walk the grid and remember what you have seen

Two loops visit every cell. A suspicious cell that has not been visited starts a cluster.

For now only that cell is marked, so every `1` counts as a cluster: the block of four in the example adds four instead of one. Its neighbours still have to be marked.

## Step 2: Mark the whole cluster

When a new cluster is found, it is traversed completely before moving on. A queue holds the pending cells: take one out, look at its four neighbours and add the ones that are suspicious and new. When the queue empties, the cluster is marked and its cells will not count again.

The important detail is marking the cell **when adding it** to the queue. If it were marked when taken out, two neighbours could add it first and it would be processed several times.

Each cell enters the queue at most once and looks at four neighbours: **O(rows × columns)** in time and memory.

## Common mistakes

- Counting diagonals as neighbours.
- Forgetting negative indices: in Python `grid[-1]` does not fail, it reads the last row, and joins clusters that do not touch.
- Comparing with the number 1: the cells hold the text `"1"`.

## Alternatives

- **Recursion:** shorter, but a very large cluster can exhaust the call stack.
- **Changing `1` to `0` when visiting:** saves memory, in exchange for modifying the caller's data. Ask first whether that is acceptable.

## Follow-up questions

- **What if they ask for the size of the largest cluster?** Count the cells that leave the queue in each cluster.
- **What if suspicious cells arrive one at a time?** A *union-find* structure keeps the clusters without traversing everything again.
- **Queue or stack?** Both visit the same cells and count the same clusters. The queue moves outwards level by level, which matters if you are asked for distances; here either will do.
