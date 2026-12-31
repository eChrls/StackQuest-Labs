# Guide: balanced events

## What you are being asked

This is the classic **stack** exercise. It assesses whether you recognise the pattern ("the last to open is the first to close") and whether you cover the edge cases without being reminded.

Counting is not enough: `([)]` has one opening and one closing of each type and is still wrong. The count says nothing about order.

## Step 1: Match every closing with the latest opening

The line is traversed once:

- an opening is pushed onto the stack;
- a closing pops the latest opening and checks that they are of the same type;
- any other character is ignored.

If a closing arrives with the stack empty, there is nothing to close and the answer is false. Checking before popping also avoids a runtime error.

One case is missing: `((` ends without any wrong closing and is accepted.

## Step 2: Check that nothing is left open

At the end, the stack holds the unclosed blocks. The line is balanced only if the stack is empty. That also solves the empty line, without special handling.

The cost is **O(n)** time and, in the worst case, **O(n)** memory: a line made only of openings.

## Common mistakes

- Popping without checking whether the stack is empty: it fails with `)`.
- Forgetting the final check: it accepts `((`.
- Using the `Stack` class: it is synchronised and its own documentation recommends `Deque`.

## Alternatives

With a single type of symbol no stack is needed: a counter that never goes below zero and ends at zero is enough.

## Follow-up questions

- **What if you have to say where the error is?** Store the position on the stack along with the symbol.
- **What if `<` can also mean "less than"?** Symbols are no longer enough: you have to understand the grammar of the line.
- **What if the text does not fit in memory?** It can be read in pieces, because only the stack has to be kept between one and the next. What can still grow is the stack, so a limit on the depth is reasonable with data from outside.
