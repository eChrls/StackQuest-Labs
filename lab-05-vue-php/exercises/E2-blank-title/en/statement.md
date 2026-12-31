# A blank title passes validation

The support team adds tasks in **Task desk** with the field at the top of the list. They often get an error they do not understand and report it as an outage.

## What happens

Someone types a few spaces (or presses the space bar by accident) and presses `Add`. The button is enabled, the request goes out and the page says `Unable to add task`.

## What should happen

- A title made only of spaces or tabs is not a title: it is never sent to the server.
- A title with real text is added as today.
- The messages of the form stay as they are.

## Rules

- Do not change the PHP service, the API or the tests.

## How to investigate

1. Press **View app**, type spaces in the field and press `Add`.
2. Open the browser developer tools, **Network** tab, and look at what is sent and what comes back.
3. Press **Test** and read what was sent to the API.

## It is solved when

- The tests of the exercise are green.
- In the app, a blank title cannot be sent, with the button or with Enter.
- You can explain what `required` checks and what it does not.
