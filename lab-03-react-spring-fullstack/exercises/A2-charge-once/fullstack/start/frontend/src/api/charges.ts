const baseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:18083';

export async function chargePayment(paymentId: string) {
  const response = await fetch(`${baseUrl}/api/payments/${paymentId}/charge`, { method: 'POST' });
  if (!response.ok) throw new Error('The charge failed');
  return response.json();
}
