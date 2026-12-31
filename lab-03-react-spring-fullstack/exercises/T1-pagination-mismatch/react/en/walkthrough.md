# Guide: the payment list skips payments

## What you are being asked

This is a contract problem between two parts that work well on their own. The backend is right, the screen counts correctly, and even so the result is wrong. What counts is locating the border where the meaning changes, not trying `+1` and `-1` until it fits.

## Diagnosis

1. In the app, page 1 of Northstar Market shows payments 6 to 10, not the five most recent. Page 3 is empty.
2. The gap is always the same size: a whole page. That rules out sorting or a slow answer, and points to an offset.
3. In the Network tab, the first request asks for `page=1` and the answer says `"page": 1` with `"totalPages": 3`. For the API, page 1 is the **second** one.
4. Cedar & Co has a single page. Asking for page 1 returns an empty list, with status 200. Nothing fails, so no error appears.

The component starts with `useState(1)` because it shows that number to a person. `getPayments` receives it in a parameter called `visualPage` and sends it as it is.

## Step 1: Translate the page at the border with the API

`getPayments` is the only place that knows both languages: it receives the page of the screen and writes the request. Subtracting one there fixes the first page, the last one and every merchant at once.

The rest of the code keeps counting from 1. The counter, the disabled buttons and the return to the first page were already right, so they do not change.

## Common mistakes

- **Starting the component with `useState(0)`.** The data becomes correct, but the counter says `Page 0 of 3`, `Next` allows one page too many and `Previous` no longer stops at the first page. Then come corrections all over the component.
- **Subtracting in two places**, in the hook and in the API module. The first page asks for `-1` and the backend answers with an error.
- **Changing the backend to count from 1.** It breaks every other client of the API.
- **Hiding the empty page** or asking for all the payments at once. The symptom goes away and the cause stays.

## Alternatives

- Store the zero-based page in the component and add one only when showing it. It is also valid if it is done in a single place, but here it would touch the counter, both buttons and three resets.
- Read the page from the answer of the server instead of keeping it in the state. It avoids two sources of truth, at the cost of handling the time while it loads.
- With many payments arriving at once, pages by number repeat or skip rows. A cursor (`after=<last id>`) avoids it.

## Follow-up questions

- **What if the API changed to count from 1 tomorrow?** Only `getPayments` changes. That is the advantage of having the conversion at the border.
- **How would you have noticed earlier?** With a test that goes through all the pages and checks that every payment appears once. A test that only looks at the number in the request accepts more mistakes.
- **Why did nobody see an error?** A page beyond the end is a valid request: it returns 200 and an empty list. An empty list on a merchant with payments is worth a message on the screen or a metric.
- **What happens if a payment arrives while someone is on page 2?** The rows move by one: a payment of page 1 appears again on page 2. A cursor or a fixed cut-off date solves it.
