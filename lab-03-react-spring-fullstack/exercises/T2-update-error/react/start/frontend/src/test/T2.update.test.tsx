import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

// The whole dashboard runs against a fake API that follows the documented contract:
// a status change answers 204 with no body, and 409 when it is rejected.
const merchants = [{ id: 'M1', name: 'Northstar Market', active: true }];
const payment = {
  id: '00000000-0000-0000-0000-000000000003', merchantId: 'M1', merchantName: 'Northstar Market',
  amount: 200, status: 'PENDING', createdAt: '2026-01-03T10:00:00Z', description: 'Awaiting capture',
};
let answer: number;
let sent: string[];

beforeEach(() => {
  answer = 204;
  sent = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input), 'http://localhost');
    if (init?.method === 'PATCH') {
      sent.push(String(init.body));
      return new Response(null, { status: answer });
    }
    if (url.pathname === '/api/merchants') return Response.json(merchants);
    if (url.pathname.endsWith('/payments')) return Response.json({ content: [payment], page: 0, size: 5, totalElements: 1, totalPages: 1 });
    return Response.json(payment);
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function press(action: string) {
  render(<App />);
  await userEvent.click(await screen.findByText('Awaiting capture'));
  await userEvent.click(await screen.findByRole('button', { name: action }));
  await waitFor(() => expect(sent).toHaveLength(1));
  // Gives the page time to react to the answer.
  await new Promise((r) => setTimeout(r, 50));
}

describe('T2', () => {
  it('shows no error after a capture the server accepts', async () => {
    await press('Capture');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows no error after marking a payment as failed', async () => {
    await press('Mark failed');
    expect(sent[0]).toContain('FAILED');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it.each([409, 500])('still reports a change the server rejects with %i', async (status) => {
    answer = status;
    await press('Capture');
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});
