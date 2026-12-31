import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { AppComponent } from '../src/app/app.component';

// Drives the rendered form the way a user does. Nothing here depends on how the component
// is built internally: only on the DOM, the HTTP requests and the two result messages.
const SUCCESS = /\bClosed\b/;
const FAILURE = /Could not close/;

let fixture: ComponentFixture<AppComponent>;
let backend: HttpTestingController;
let page: HTMLElement;

const requests = () => backend.match((r) => r.url.endsWith('/close'));
// Visible text of every element, separated by spaces so that neighbours do not run together.
const text = () =>
  [...page.querySelectorAll('*')]
    .flatMap((element) => [...element.childNodes])
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent?.trim())
    .filter(Boolean)
    .join(' ');

async function render() {
  // Not whenStable(): it would wait for the HTTP requests these tests leave pending on purpose.
  await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
}

async function attemptClose(subject: string) {
  const input = page.querySelector<HTMLInputElement>('input')!;
  input.focus();
  input.value = subject;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  input.blur();
  await render();
  page.querySelector<HTMLButtonElement>('form button')!.click();
  await render();
}

async function succeed(request: TestRequest) {
  request.flush({ id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', priority: 'LOW', status: 'CLOSED' });
  await render();
}

async function fail(request: TestRequest) {
  request.flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });
  await render();
}

beforeEach(async () => {
  TestBed.configureTestingModule({ imports: [AppComponent], providers: [provideHttpClientTesting()] });
  fixture = TestBed.createComponent(AppComponent);
  backend = TestBed.inject(HttpTestingController);
  page = fixture.nativeElement;
  document.body.appendChild(page);
  await render();
});

afterEach(() => page.remove());

it('Guard: a valid close sends one request and reports success', async () => {
  await attemptClose('Printer is down');
  const sent = requests();
  expect(sent.length, 'requests sent by a valid form').toBe(1);
  expect(sent[0].request.body).toMatchObject({ subject: 'Printer is down' });
  await succeed(sent[0]);
  expect(text()).toMatch(SUCCESS);
  expect(text()).not.toMatch(FAILURE);
});

it('E2: an invalid form blocks submit and shows why', async () => {
  await attemptClose('');
  expect.soft(requests().length, 'requests sent with an empty subject').toBe(0);

  const flagged = page.querySelector('input')!.getAttribute('aria-invalid') === 'true';
  const explained = [...page.querySelectorAll('[role="alert"]')].some((e) => e.textContent?.trim());
  expect.soft(flagged || explained, 'subject has aria-invalid="true" or a role="alert" message').toBe(true);
});

it('I1: a failed close never looks like a success', async () => {
  await attemptClose('First attempt');
  await fail(requests()[0]);
  expect.soft(text(), 'after a failed close').toMatch(FAILURE);
  expect.soft(text(), 'after a failed close').not.toMatch(SUCCESS);
  expect.soft(requests().length, 'automatic repeats of a failed close').toBe(0);

  await attemptClose('Second attempt');
  await succeed(requests()[0]);
  expect.soft(text(), 'after a successful close').toMatch(SUCCESS);
  expect.soft(text(), 'after a successful close').not.toMatch(FAILURE);

  await attemptClose('Third attempt');
  expect.soft(text(), 'while a new close is pending').not.toMatch(SUCCESS);
  const pending = requests();
  await attemptClose('Impatient second click');
  pending.push(...requests());
  const active = pending.filter((r) => !r.cancelled);
  expect.soft(active.length, 'live requests after clicking twice').toBe(1);

  for (const request of active) await fail(request);
  expect.soft(text(), 'after success and then failure').toMatch(FAILURE);
  expect.soft(text(), 'after success and then failure').not.toMatch(SUCCESS);
});
