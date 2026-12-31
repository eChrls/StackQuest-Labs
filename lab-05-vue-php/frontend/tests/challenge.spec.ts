import {createServer, type Server} from 'node:http';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';

// Loads the real src/main.ts against a small fake API that follows the documented contract:
// it lists only OPEN tasks and rejects blank titles. The tests only look at the page and at
// the requests received, so they do not depend on the backend tickets or on how the Vue code
// is organised.
type Task = {id: number; title: string; status: string; note: string | null};

const {port, origin} = window.location;
const nodeFetch = globalThis.fetch;
let server: Server;
let tasks: Task[];
let posts: {path: string; title?: string}[];
let rejectCompletion: boolean;

beforeEach(async () => {
  tasks = [
    {id: 1, title: 'Prepare invoice', status: 'OPEN', note: null},
    {id: 2, title: 'Archive contract', status: 'DONE', note: 'completed'},
    {id: 3, title: 'Call supplier', status: 'OPEN', note: null},
  ];
  posts = [];
  rejectCompletion = false;

  server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const reply = (status: number, data: unknown) => {
      res.writeHead(status, {'Content-Type': 'application/json', Connection: 'close'});
      res.end(JSON.stringify(data));
    };
    const path = new URL(req.url!, origin).pathname;
    if (req.method === 'GET' && path === '/api/tasks') return reply(200, tasks.filter((t) => t.status === 'OPEN'));
    if (req.method !== 'POST') return reply(404, {error: 'not found'});

    const title = body ? JSON.parse(body).title : undefined;
    posts.push({path, title});
    if (path === '/api/tasks') {
      if (!title?.trim()) return reply(422, {error: 'Title required'});
      const task = {id: tasks.length + 1, title: title.trim(), status: 'OPEN', note: null};
      tasks.push(task);
      return reply(200, task);
    }
    const task = tasks.find((t) => path === `/api/tasks/${t.id}/complete`);
    if (!task || rejectCompletion) return reply(403, {error: 'Forbidden'});
    task.status = 'DONE';
    return reply(200, task);
  });
  await new Promise<void>((resolve) => server.listen(Number(port), '127.0.0.1', resolve));

  // Node's fetch does not know the page origin; browsers resolve relative URLs against it.
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => nodeFetch(new URL(url, origin), init));
  document.body.innerHTML = '<div id="app"></div>';
  vi.resetModules();
  await import('../src/main');
  await vi.waitFor(() => expect(visibleTasks(), 'tasks after loading').toEqual(['Prepare invoice', 'Call supplier']));
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await new Promise((resolve) => server.close(resolve));
});

const visibleTasks = () =>
  [...document.querySelectorAll('li')].map((li) => li.textContent!.replace(/Complete\s*$/, '').trim());

const alertText = () => document.querySelector('[role="alert"]')?.textContent?.trim() ?? '';

function clickComplete(title: string) {
  const row = [...document.querySelectorAll('li')].find((li) => li.textContent!.includes(title))!;
  row.querySelector('button')!.click();
}

async function submitTitle(title: string) {
  const input = document.querySelector<HTMLInputElement>('form input')!;
  input.value = title;
  input.dispatchEvent(new Event('input', {bubbles: true}));
  input.dispatchEvent(new Event('change', {bubbles: true}));
  await new Promise((resolve) => setTimeout(resolve, 20));
  document.querySelector<HTMLButtonElement>('form button')!.click();
}

const addedTitles = () => posts.filter((p) => p.path === '/api/tasks').map((p) => p.title);

it('Guard: a rejected completion keeps the task and shows the error', async () => {
  rejectCompletion = true;
  clickComplete('Prepare invoice');
  await vi.waitFor(() => expect(alertText()).not.toBe(''));
  await vi.waitFor(() => expect(visibleTasks()).toEqual(['Prepare invoice', 'Call supplier']));
});

it('Guard: a valid title is added to the list', async () => {
  await submitTitle('Buy paper');
  await vi.waitFor(() => expect(visibleTasks()).toEqual(['Prepare invoice', 'Call supplier', 'Buy paper']));
  expect(addedTitles()).toHaveLength(1);
});

it('E1: completing a task removes it from the visible list', async () => {
  clickComplete('Prepare invoice');
  await vi.waitFor(() => expect(posts.map((p) => p.path)).toEqual(['/api/tasks/1/complete']));
  await vi.waitFor(() => expect(visibleTasks(), 'open list after completing "Prepare invoice"').toEqual(['Call supplier']));
  expect(posts, 'requests sent by one click').toHaveLength(1);
});

it('E2: a whitespace-only title is never sent', async () => {
  await submitTitle('   ');
  await new Promise((resolve) => setTimeout(resolve, 100));
  // The valid title proves the form still works and that every earlier request has had its turn.
  await submitTitle('Buy paper');
  await vi.waitFor(() => expect(addedTitles().at(-1)?.trim()).toBe('Buy paper'));
  expect(addedTitles().filter((t) => !t?.trim()), 'blank titles sent to the API').toEqual([]);
});
