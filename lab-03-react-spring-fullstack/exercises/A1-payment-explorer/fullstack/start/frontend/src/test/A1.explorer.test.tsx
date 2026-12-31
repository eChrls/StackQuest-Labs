import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PaymentExplorer from '../components/PaymentExplorer';

// A fake API that follows the contract of the statement, with a thousand payments.
const statuses = ['CAPTURED', 'PENDING', 'FAILED', 'REFUNDED'];
const ledger = Array.from({ length: 1000 }, (_, i) => ({
  id: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`, merchantId: i % 2 ? 'M2' : 'M1', merchantName: '', amount: i,
  status: statuses[i % 4], createdAt: '2026-01-01T10:00:00Z', description: `${i % 5 ? 'Order' : 'Invoice'} ${i}`,
}));
let requests: URL[];
let delay: (url: URL) => number;
const later = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  requests = [];
  delay = () => 5;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input), 'http://localhost');
    if (url.pathname === '/api/merchants') return Response.json([{ id: 'M1', name: 'Northstar Market', active: true }, { id: 'M2', name: 'Cedar & Co', active: true }]);
    requests.push(url);
    await later(delay(url));
    if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const q = url.searchParams;
    // Without paging parameters the answer is every payment in one array, as the API did before.
    if (!q.has('page') && !q.has('size')) return Response.json(ledger);
    const page = Number(q.get('page') ?? 0);
    const size = Math.min(Number(q.get('size') ?? 20), 100);
    const found = ledger.filter((p) =>
      (!q.get('merchantId') || p.merchantId === q.get('merchantId')) &&
      (!q.get('status') || p.status === q.get('status')) &&
      p.description.toLowerCase().includes((q.get('q') ?? '').toLowerCase()));
    return Response.json({ content: found.slice(page * size, (page + 1) * size), page, size, totalElements: found.length, totalPages: Math.ceil(found.length / size) });
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const rows = () => within(screen.getByRole('table', { name: 'Payments' })).queryAllByRole('row').slice(1);
const column = (n: number) => rows().map((r) => r.querySelectorAll('td')[n]?.textContent);
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const choose = (label: string, value: string) => userEvent.selectOptions(screen.getByLabelText(label), value);
const loaded = async (counter: RegExp) => {
  await screen.findByText(counter);
  await waitFor(() => expect(rows().length).toBeGreaterThan(0));
};

describe('A1', () => {
  it('asks the server for one page at a time', async () => {
    render(<PaymentExplorer />);
    await loaded(/Page 1 of 50$/);
    expect(rows()).toHaveLength(20);
    expect(screen.getByText(/1000 payments/)).toBeInTheDocument();
    for (const url of requests) {
      expect(url.searchParams.get('page')).toBe('0');
      expect(url.searchParams.get('size')).toBe('20');
    }
  });

  it('moves between pages and stops at both ends', async () => {
    render(<PaymentExplorer />);
    await loaded(/Page 1 of 50$/);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await press('Next');
    await waitFor(() => expect(column(2)[0]).toBe('Invoice 20'));
    expect(screen.getByText(/Page 2 of 50$/)).toBeInTheDocument();
    await press('Previous');
    await waitFor(() => expect(column(2)[0]).toBe('Invoice 0'));
    await choose('Status', 'FAILED');
    await choose('Merchant', 'M1');
    await loaded(/Page 1 of 13$/);
    for (let i = 2; i <= 13; i += 1) {
      await press('Next');
      await loaded(new RegExp(`Page ${i} of 13$`));
    }
    await loaded(/Page 13 of 13$/);
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('sends the filters to the server and goes back to the first page', async () => {
    render(<PaymentExplorer />);
    await loaded(/Page 1 of 50$/);
    await press('Next');
    await loaded(/Page 2 of 50$/);
    await choose('Status', 'PENDING');
    await loaded(/Page 1 of 13$/);
    await waitFor(() => expect(new Set(column(3))).toEqual(new Set(['PENDING'])));
    const last = requests.at(-1)!.searchParams;
    expect([last.get('status'), last.get('page')]).toEqual(['PENDING', '0']);
  });

  it('waits for a pause in the typing before searching', async () => {
    render(<PaymentExplorer />);
    await loaded(/Page 1 of 50$/);
    requests = [];
    await userEvent.type(screen.getByLabelText('Description contains'), 'invoice');
    await loaded(/Page 1 of 10$/);
    expect(requests.at(-1)!.searchParams.get('q')).toBe('invoice');
    expect(requests.length).toBeLessThanOrEqual(3);
  });

  it('ignores the answer to an older search that arrives late', async () => {
    delay = (url) => (url.searchParams.get('status') === 'FAILED' ? 250 : 5);
    render(<PaymentExplorer />);
    await loaded(/Page 1 of 50$/);
    await choose('Status', 'FAILED');
    await waitFor(() => expect(requests.some((u) => u.searchParams.get('status') === 'FAILED')).toBe(true));
    await choose('Status', 'CAPTURED');
    await later(500);
    expect(new Set(column(3))).toEqual(new Set(['CAPTURED']));
  });

  it('says when nothing matches', async () => {
    render(<PaymentExplorer />);
    await loaded(/Page 1 of 50$/);
    await userEvent.type(screen.getByLabelText('Description contains'), 'zzz');
    expect(await screen.findByText('No payments match')).toBeInTheDocument();
  });
});
