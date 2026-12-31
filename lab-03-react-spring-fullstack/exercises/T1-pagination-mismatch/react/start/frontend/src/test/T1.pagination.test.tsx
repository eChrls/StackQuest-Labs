import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

// The whole dashboard runs against a fake API that follows the documented contract:
// `page` starts at 0 and `size` limits each page. The tests only look at the screen.
const merchants = [
  { id: 'M1', name: 'Northstar Market', active: true },
  { id: 'M2', name: 'Cedar & Co', active: true },
];
const order = (merchantId: string, n: number, status = 'CAPTURED') => ({
  id: `00000000-0000-0000-0000-${merchantId}${String(n).padStart(10, '0')}`,
  merchantId, merchantName: merchantId, amount: n, status,
  createdAt: '2026-01-01T10:00:00Z', description: `${merchantId} order ${n}`,
});
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const ledger = [
  ...range(1, 12).map((n) => order('M1', n, n % 2 ? 'CAPTURED' : 'PENDING')),
  ...range(1, 3).map((n) => order('M2', n)),
];

beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input), 'http://localhost');
    if (url.pathname === '/api/merchants') return Response.json(merchants);
    const [, merchantId] = url.pathname.match(/^\/api\/merchants\/(\w+)\/payments$/) ?? [];
    const page = Number(url.searchParams.get('page') ?? 0);
    const size = Number(url.searchParams.get('size') ?? 5);
    if (!merchantId || page < 0) return new Response(null, { status: 400 });
    const status = url.searchParams.get('status');
    const all = ledger.filter((p) => p.merchantId === merchantId && (!status || p.status === status));
    return Response.json({
      content: all.slice(page * size, (page + 1) * size), page, size,
      totalElements: all.length, totalPages: Math.ceil(all.length / size),
    });
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const rows = () => screen.queryAllByText(/^M\d order \d+$/).map((e) => e.textContent);
const orders = (merchantId: string, numbers: number[]) => numbers.map((n) => `${merchantId} order ${n}`);
const shows = (expected: string[]) => waitFor(() => expect(rows()).toEqual(expected));
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

describe('T1', () => {
  it('opens on the first five payments', async () => {
    render(<App />);
    await screen.findByText(/^Page 1 of 3$/);
    await shows(orders('M1', range(1, 5)));
  });

  it('walks through every payment once, without gaps or repeats', async () => {
    render(<App />);
    const seen: (string | null)[] = [];
    await screen.findByText(/^Page 1 of 3$/);
    await waitFor(() => expect(rows()).toHaveLength(5));
    seen.push(...rows());
    for (const page of [2, 3]) {
      const before = rows();
      await press('Next');
      await screen.findByText(`Page ${page} of 3`);
      await waitFor(() => expect(rows()).not.toEqual(before));
      seen.push(...rows());
    }
    expect(seen).toEqual(orders('M1', range(1, 12)));
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('goes back to the page it came from', async () => {
    render(<App />);
    await screen.findByText(/^Page 1 of 3$/);
    await press('Next');
    await shows(orders('M1', range(6, 10)));
    await press('Previous');
    await screen.findByText(/^Page 1 of 3$/);
    await shows(orders('M1', range(1, 5)));
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  });

  it('starts again on the first page after changing the filter or the merchant', async () => {
    render(<App />);
    await screen.findByText(/^Page 1 of 3$/);
    await press('Next');
    await userEvent.selectOptions(screen.getByLabelText('Payment status'), 'PENDING');
    await screen.findByText(/^Page 1 of 2$/);
    await shows(orders('M1', [2, 4, 6, 8, 10]));
    await userEvent.selectOptions(screen.getByLabelText('Payment status'), 'ALL');
    await press(/Cedar & Co/);
    await screen.findByText(/^Page 1 of 1$/);
    await shows(orders('M2', range(1, 3)));
  });
});
