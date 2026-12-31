import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

// The whole dashboard runs against a fake API that follows the contract of the statement.
const merchants = [{ id: 'M1', name: 'Northstar Market', active: true }];
type Row = { id: string; merchantId: string; merchantName: string; amount: number; status: string; createdAt: string; description: string };
let ledger: Row[];
let keys: (string | null)[];
/** What happens to the next charge requests, in order. By default they work. */
let next: ('lost' | 'error' | 'already')[];
const later = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  keys = [];
  next = [];
  ledger = [3, 7].map((n) => ({
    id: `00000000-0000-0000-0000-00000000000${n}`, merchantId: 'M1', merchantName: 'Northstar Market',
    amount: n * 10, status: 'PENDING', createdAt: '2026-01-03T10:00:00Z', description: `Order ${n}`,
  }));
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input), 'http://localhost');
    if (url.pathname === '/api/merchants') return Response.json(merchants);
    if (url.pathname.endsWith('/payments')) {
      return Response.json({ content: ledger.map((p) => ({ ...p })), page: 0, size: 5, totalElements: 2, totalPages: 1 });
    }
    const row = ledger.find((p) => p.id === url.pathname.split('/')[3])!;
    if (init?.method !== 'POST') return Response.json({ ...row });
    keys.push(new Headers(init.headers).get('Idempotency-Key'));
    const fate = next.shift();
    await later(50);
    if (fate === 'lost') throw new TypeError('Failed to fetch');
    if (fate === 'error') return new Response(null, { status: 500 });
    const charged = fate === 'already';
    row.status = 'CAPTURED';
    if (charged) return new Response(null, { status: 409 });
    return Response.json({ paymentId: row.id, status: 'CAPTURED', providerReference: 'ch_1' });
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const detail = () => screen.getByText('PAYMENT DETAIL').closest('section')!;
const charge = () => within(detail()).getByRole('button', { name: /^Charg/ });
const charged = () => waitFor(() => {
  expect(within(detail()).getByText('CAPTURED')).toBeInTheDocument();
  expect(within(detail()).queryByRole('button', { name: /^Charg/ })).not.toBeInTheDocument();
});
const open = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(name) }));
  await waitFor(() => expect(within(detail()).getByRole('heading', { name })).toBeInTheDocument());
};

describe('A2', () => {
  it('sends one request for a double click', async () => {
    render(<App />);
    await open('Order 3');
    await userEvent.dblClick(charge());
    await charged();
    expect(keys).toHaveLength(1);
    expect(keys[0]).toBeTruthy();
  });

  it('repeats a charge whose answer was lost with the same key', async () => {
    next = ['lost'];
    render(<App />);
    await open('Order 3');
    await userEvent.click(charge());
    await within(detail()).findByRole('alert');
    await waitFor(() => expect(charge()).toBeEnabled());
    await userEvent.click(charge());
    await charged();
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[0]).toBeTruthy();
  });

  it('lets the user try again after a server error', async () => {
    next = ['error'];
    render(<App />);
    await open('Order 3');
    await userEvent.click(charge());
    await within(detail()).findByRole('alert');
    await waitFor(() => expect(charge()).toBeEnabled());
    await userEvent.click(charge());
    await charged();
  });

  it('uses another key for another payment', async () => {
    render(<App />);
    await open('Order 3');
    await userEvent.click(charge());
    await charged();
    await open('Order 7');
    await userEvent.click(charge());
    await charged();
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBeTruthy();
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('shows the truth when the payment was already charged somewhere else', async () => {
    next = ['already'];
    render(<App />);
    await open('Order 3');
    await userEvent.click(charge());
    await charged();
    expect(screen.getByText(/already charged/i)).toBeInTheDocument();
  });
});
