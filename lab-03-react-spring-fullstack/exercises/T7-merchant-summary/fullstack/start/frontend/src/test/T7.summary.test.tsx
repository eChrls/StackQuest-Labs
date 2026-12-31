import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

// The whole dashboard runs against a fake API that follows the contract of the statement.
const merchants = [
  { id: 'M1', name: 'Northstar Market', active: true },
  { id: 'M2', name: 'Cedar & Co', active: true },
];
const summaries: Record<string, object> = {
  M1: { merchantId: 'M1', merchantName: 'Northstar Market', totalPayments: 12, capturedCount: 5, capturedAmount: 625.5, pendingCount: 3, pendingAmount: 375, failedCount: 2, refundedCount: 2 },
  M2: { merchantId: 'M2', merchantName: 'Cedar & Co', totalPayments: 3, capturedCount: 1, capturedAmount: 40, pendingCount: 1, pendingAmount: 20, failedCount: 1, refundedCount: 0 },
};
let delay: Record<string, number>;
let broken: boolean;
const later = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  delay = {};
  broken = false;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input), 'http://localhost');
    if (url.pathname === '/api/merchants') return Response.json(merchants);
    const [, merchant, what] = url.pathname.match(/^\/api\/merchants\/(\w+)\/(payments|summary)$/) ?? [];
    if (what === 'payments') return Response.json({ content: [], page: 0, size: 5, totalElements: 0, totalPages: 1 });
    await later(delay[merchant] ?? 10);
    if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    return broken ? new Response(null, { status: 500 }) : Response.json(summaries[merchant]);
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const card = () => screen.getByRole('region', { name: 'Merchant summary' });
const has = (...texts: (string | RegExp)[]) => waitFor(() => {
  const content = card().textContent!.replace(/\s+/g, ' ');
  for (const text of texts) expect(content).toMatch(text);
});

describe('T7', () => {
  it('shows the summary of the selected merchant', async () => {
    render(<App />);
    await has(/Northstar Market/, /Total payments\D*12/, /Captured\D*5\D*\$625\.50/, /Pending\D*3\D*\$375\.00/, /Failed\D*2/, /Refunded\D*2/);
  });

  it('says it is loading', async () => {
    delay.M1 = 200;
    render(<App />);
    await waitFor(() => expect(within(card()).getByText('Loading summary...')).toBeInTheDocument());
    await has(/Total payments\D*12/);
    expect(within(card()).queryByText('Loading summary...')).not.toBeInTheDocument();
  });

  it('says so when the summary cannot be loaded', async () => {
    broken = true;
    render(<App />);
    await waitFor(() => expect(within(card()).getByRole('alert')).toHaveTextContent('Unable to load summary'));
  });

  it('follows the merchant, without keeping the figures of the previous one', async () => {
    render(<App />);
    await has(/Total payments\D*12/);
    delay.M2 = 100;
    await userEvent.click(screen.getByRole('button', { name: /Cedar & Co/ }));
    expect(card().textContent).not.toContain('625.50');
    await has(/Cedar & Co/, /Total payments\D*3/, /Captured\D*1\D*\$40\.00/);
  });

  it('is not overwritten by an answer that arrives late', async () => {
    delay.M1 = 200;
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /Cedar & Co/ }));
    await has(/Total payments\D*3/);
    await later(300);
    expect(card().textContent).not.toContain('625.50');
    expect(card().textContent).toContain('$40.00');
  });
});
