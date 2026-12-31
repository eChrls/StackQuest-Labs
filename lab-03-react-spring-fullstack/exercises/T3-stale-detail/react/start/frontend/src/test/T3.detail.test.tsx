import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

// The whole dashboard runs against a fake API that keeps its own data, like the real one.
const merchants = [{ id: 'M1', name: 'Northstar Market', active: true }];
type Row = { id: string; merchantId: string; merchantName: string; amount: number; status: string; createdAt: string; description: string };
let ledger: Row[];
let answer: number;

beforeEach(() => {
  answer = 204;
  ledger = [3, 7].map((n) => ({
    id: `00000000-0000-0000-0000-00000000000${n}`, merchantId: 'M1', merchantName: 'Northstar Market',
    amount: n * 10, status: 'PENDING', createdAt: '2026-01-03T10:00:00Z', description: `Order ${n}`,
  }));
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input), 'http://localhost');
    if (url.pathname === '/api/merchants') return Response.json(merchants);
    if (url.pathname.endsWith('/payments')) {
      return Response.json({ content: ledger.map((p) => ({ ...p })), page: 0, size: 5, totalElements: ledger.length, totalPages: 1 });
    }
    const id = url.pathname.split('/')[3];
    const row = ledger.find((p) => p.id === id)!;
    if (init?.method === 'PATCH') {
      if (answer === 204) row.status = JSON.parse(String(init.body)).status;
      return new Response(null, { status: answer });
    }
    return Response.json({ ...row });
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const detail = () => screen.getByText('PAYMENT DETAIL').closest('section')!;
const row = (name: string) => screen.getAllByRole('button', { name: new RegExp(name) })[0];
const open = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(name) }));
  await screen.findByText('PAYMENT DETAIL');
};

describe('T3', () => {
  it.each([['Capture', 'CAPTURED'], ['Mark failed', 'FAILED']])('shows the new status in the detail panel after "%s"', async (action, status) => {
    render(<App />);
    await open('Order 3');
    await userEvent.click(within(detail()).getByRole('button', { name: action }));
    await waitFor(() => expect(within(detail()).getByText(status)).toBeInTheDocument());
    expect(within(detail()).queryByRole('button', { name: 'Capture' })).not.toBeInTheDocument();
  });

  it('shows the new status in the list too, and leaves the other payments alone', async () => {
    render(<App />);
    await open('Order 3');
    await userEvent.click(within(detail()).getByRole('button', { name: 'Capture' }));
    await waitFor(() => expect(within(row('Order 3')).getByText('CAPTURED')).toBeInTheDocument());
    expect(within(row('Order 7')).getByText('PENDING')).toBeInTheDocument();
  });

  it('keeps the old status when the server rejects the change', async () => {
    answer = 409;
    render(<App />);
    await open('Order 3');
    await userEvent.click(within(detail()).getByRole('button', { name: 'Capture' }));
    await screen.findByRole('status');
    expect(within(detail()).getByText('PENDING')).toBeInTheDocument();
    expect(within(row('Order 3')).getByText('PENDING')).toBeInTheDocument();
  });
});
