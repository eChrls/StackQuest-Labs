import { useState } from 'react';
import { chargePayment } from '../api/charges';

export default function ChargeButton({ paymentId, onCharged }: { paymentId: string; onCharged: () => void }) {
  const [error, setError] = useState('');

  async function charge() {
    setError('');
    try {
      await chargePayment(paymentId);
      onCharged();
    } catch {
      setError('The charge failed. Try again.');
    }
  }

  return (
    <>
      <button onClick={charge}>Charge</button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
