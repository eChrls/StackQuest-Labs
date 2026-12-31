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
- `watch` lists what the process does not reload by itself. A change there restarts the process if `restart` is set, and always refreshes the view. Vite and Angular bring their own hot reload and need no `watch`.

## Running it

`stackquest-app`, a small Node program in the web images, starts the processes, watches the files, restarts what is needed and answers `GET :7999/status` with the state, a generation number and the last lines of output. The launcher starts it with `docker exec` the first time the view is opened, so an exercise that does not use it spends no memory. A backend that does not compile shows its output in the view and is tried again on the next save.

Status answers come from the learner's container: the launcher limits their size and time and the page shows them as text.
