// The tests use your service from outside, over HTTP, as a client would.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll } from 'vitest';

let base = '';
/** Why the service is not there: every request reports it, so each test fails with the reason. */
let startupError: Error | null = null;

async function freePort() {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** Runs `npm start` once for the test file that calls it. */
export function useService() {
  let stop = () => {};
  beforeAll(async () => {
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    const child = spawn('npm', ['start'], {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
      env: { ...process.env, PORT: String(port) },
      // A group of its own, so that npm and the server can be stopped together.
      detached: true,
    });
    let output = '';
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    stop = () => {
      try {
        process.kill(-child.pid!, 'SIGKILL');
      } catch {
        // It had already ended.
      }
    };
    const end = Date.now() + 15_000;
    while (!(await fetch(base).then(() => true, () => false))) {
      if (child.exitCode !== null || Date.now() > end) {
        stop();
        startupError = new Error(`Nothing answered on PORT after "npm start":\n${output}`);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }, 20_000);
  afterAll(() => stop());
}

export async function call(method: string, path: string, body?: unknown) {
  if (startupError) throw startupError;
  const response = await fetch(base + path, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await response.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: response.status, body: json };
}

let days = 0;
/** A date that no other test of this file has used. */
export const newDate = () => new Date(Date.UTC(2027, 0, 4 + days++)).toISOString().slice(0, 10);

export const booking = (date: string, from: string, to: string, extra: Record<string, unknown> = {}) => ({
  room: 'atlas',
  title: 'Planning',
  attendees: 3,
  start: `${date}T${from}:00Z`,
  end: `${date}T${to}:00Z`,
  ...extra,
});

export const create = (date: string, from: string, to: string, extra: Record<string, unknown> = {}) =>
  call('POST', '/bookings', booking(date, from, to, extra));
