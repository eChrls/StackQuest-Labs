# App view: design

Date: 2026-12-31. Extends [StackQuest Web](2026-12-26-stackquest-web-design.md).

## What it is

Exercises with an interface show a **View app** button. It opens the running application next to the editor, and the view refreshes on save. Nothing else is installed and no more ports are published.

## Declaring an application

```yaml
hosts: [backend]            # names that point to the session itself
links:                      # dependencies already in the work image
  frontend/node_modules: /opt/stackquest/modules/lab-03/node_modules
app:
  port: 5173                # what the view shows
  processes:
    - { name: backend, in: backend, run: stackquest-spring com.lab3.Lab3Application, watch: [src/main], restart: true, ready: "http://127.0.0.1:8081/api/merchants" }
    - { name: frontend, in: frontend, run: npm run dev, ready: "http://127.0.0.1:5173/" }
```

- `ready` is an address that must answer without a server error.
- `watch` lists what the process does not reload by itself. A change there restarts the process if `restart` is set, and always refreshes the view. Vite and Angular bring their own hot reload and need no `watch`, except React: its hot reload keeps the state, so data loaded before a fix stays on the screen. React exercises watch `src`, which loads the page again.

## Running it

`stackquest-app`, a small Node program in the web images, starts the processes, watches the files, restarts what is needed and answers `GET :7999/status` with the state, a generation number and the last lines of output. The launcher starts it with `docker exec` the first time the view is opened, so an exercise that does not use it spends no memory. A backend that does not compile shows its output in the view and is tried again on the next save.

Status answers come from the learner's container: the launcher limits their size and time and the page shows them as text.

## Its own origin

The application is code that nobody has reviewed: it must not call the API of the launcher, read its cookie or touch the editor. Each session shows it at `http://<token>.localhost:<port>`: same launcher and same published port, but a different origin for the browser.

| Host | Reaches |
|---|---|
| `localhost:<port>`, `127.0.0.1:<port>` | The launcher: menu, API and editor |
| `<token>.localhost:<port>` | Only the application of that session, whatever the path |
| `launcher:17300`, inside Docker | Only the internal channel of the editor extension |
| Anything else | 4xx |

- **Token.** 128 random bits, used only for this. It is neither the launcher cookie nor the token of the extension, and it stops working when the session stops or ends.
- **Origin.** Every change in the API and every WebSocket must come from the launcher's own origin, and the WebSocket of the application from its own. `SameSite` is not enough, because a browser may treat `*.localhost` as the same site. The API and the editor also refuse requests that the browser marks as coming from another site.
- **Cookies.** The launcher cookie has no `Domain` and is removed before calling the application. `Domain` is removed from the cookies that the application sets.
- **Editor.** code-server can forward ports at `/edit/<id>/proxy/<port>/`, which would show the application on the origin of the launcher. The images turn it off and the launcher answers 404.
- **Frames.** The view is a `sandbox` frame without `allow-top-navigation`. The launcher cannot be framed, and the application only by the launcher.
- **From inside Docker.** The session network is internal, so sessions reach neither the internet nor the ports of the computer. What arrives at the launcher through that network only gets the internal channel. This also covers a request that the learner's backend or dev server makes. A `stackquest` network created by an earlier version is not internal: finish the sessions, stop the launcher with `docker compose down`, delete it with `docker network rm stackquest`, and the launcher creates it again.

If the browser cannot resolve the address, the view says so and explains what to do.

**Rejected: the same origin under `/app/<id>/`.** It is only safe in a frame without `allow-same-origin`. There, routers and `localStorage` fail, and every Lab would need a base path for its addresses, its API and its hot reload.

## Limits

- Checked with Vite (React, Vue) and Angular, including the three applications of Lab 09 with their CMS. Angular with a production build needs `--no-hmr` to refresh.
- Checked in Chromium only. Firefox documents support for `*.localhost`; it was not tested. Old versions of Safari may not resolve it.
- Refreshing after a backend change goes back to the first page of the application, because the launcher cannot read the current address of another origin.
- Inside the view, cookies of the application count as third-party and the browser may drop them. They work with **New tab**. No Lab uses cookies today.
- The learner can still open the token's address in another tab. It only shows their own application.
