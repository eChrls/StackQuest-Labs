# The payment list skips payments

The operations team uses the **Merchant Payments** dashboard to check every payment of a merchant, page by page. This morning they closed the day with payments that nobody had reviewed.

## What happens

Northstar Market (`M1`) has 12 payments, shown five per page, newest first.

- The most recent payments never appear, on any page.
- The last page is empty, although the counter says `Page 3 of 3`.
- Cedar & Co (`M2`) has three payments and the list shows none.

The API team has checked the backend: its answers are correct and other clients depend on them.

## What should happen

- The dashboard opens on the five most recent payments.
- `Next` and `Previous` go through all the payments, without gaps or repeats.
- The counter still starts at `Page 1`: that is what people expect to read.
- Changing the merchant or the status filter goes back to the first page.

## Rules

- Do not change the API: neither its parameters nor its answers.
- Do not load all the payments at once to page them in the browser.
- Do not change the tests.

## How to investigate

1. Press **View app** and go through the pages of Northstar Market.
2. Open the browser developer tools, **Network** tab, and compare what you see with what is requested and answered.
3. Press **Test** and read what was expected and what arrived.

## It is solved when

- The tests of the exercise are green.
- In the app, the 12 payments appear once each.
- You can explain which part of the code should know how the API counts pages, and why.
