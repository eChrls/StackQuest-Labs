# Guide: shuffle a playlist

## What you are being asked

This is a *greedy* algorithm with a priority queue: at each step the best option is picked according to a fixed rule. The rule is already given, so what is assessed is whether you choose structures that apply it quickly and correctly.

Sorting just once is not enough: every song that plays changes how many its artist has left, and with that the order.

## Step 1: Group by artist

`ArtistSongs` gathers what the rule needs: the name, the first position and a queue with the pending songs. The queue keeps their original order and its size says how many are left.

For now they are returned artist by artist. All the songs are there, in their relative order, but not spread out.

## Step 2: Pick the one with the most left

A `PriorityQueue` gives the priority artist without walking through all of them. Its order has two levels: most songs left and, on a tie, first appearance.

At each step the artist **leaves** the queue, a song plays and they go back in if they have more. That order matters: a `PriorityQueue` does not notice changes in the elements it already holds.

Rule 3 is still missing: an artist with many songs is picked several times in a row.

## Step 3: Do not repeat while there is an alternative

If the head is the artist that just played and there is another, the second is used and the first goes back into the queue. If there is no other, repeat, as rule 4 allows.

With n songs and a artists, each step does a fixed number of queue operations: **O(n log a)** time and **O(n)** memory.

## Common mistakes

- Changing the pending songs of an artist that is still inside the `PriorityQueue`.
- Forgetting to put the set-aside artist back: songs are lost.
- Finding the maximum by walking through every artist at each step: too slow with many artists.

## Alternatives

The previous artist can be set aside for a whole turn and put back after the next one. It does the same with one comparison fewer, but the end has to be handled separately.

## Follow-up questions

- **Does this rule avoid every possible repetition?** It reduces repetitions because it spends the dominant artist first. They are unavoidable when one has more songs than all the others together plus one.
- **What if each artist had to be at least k songs apart?** Keep the last k artists aside in a waiting queue.
- **What if it had to look random?** Break ties at random instead of by first appearance.
