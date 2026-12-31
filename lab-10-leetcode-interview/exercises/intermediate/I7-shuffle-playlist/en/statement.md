# Shuffle a playlist

When a playlist has many songs by the same artist, shuffle mode gets boring. The application wants to **spread them out so that the same artist does not play twice in a row** whenever there is an alternative.

Implement `getShuffledPlaylist`. Each song is a pair `[title, artist]`. Return the same songs in the new order.

## Rules

At each step:

1. Pick the artist with **the most songs left**.
2. On a tie, the one that appeared first in the original list.
3. Do not repeat the previous artist while another one has songs left.
4. If only that artist is left, repeating is allowed.

In addition, songs by the same artist keep their original order and each song plays exactly once.

## Example

| Original order | Result |
|---|---|
| FirstLight, Nova | FirstLight, Nova |
| SecondWind, Nova | BlueSky, Orbit |
| BlueSky, Orbit | SecondWind, Nova |
| NightDrive, Nova | OceanView, Pulse |
| FinalCall, Nova | NightDrive, Nova |
| OceanView, Pulse | FinalCall, Nova |

The last two repeat the artist because only Nova songs are left.

## Solved when

- All the exercise tests are green, including the one with 200,000 songs.
- You do not walk through every artist to choose each song.
- You can explain what happens to the previous artist at each step.
