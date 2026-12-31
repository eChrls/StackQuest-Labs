import { useEffect, useState } from 'react';
import { getMerchants } from '../api/payments';
import type { Merchant, Payment } from '../types/domain';
import './explorer.css';

const baseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:18083';

export default function PaymentExplorer() {
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [merchantId, setMerchantId] = useState('');
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');

  useEffect(() => { getMerchants().then(setMerchants); }, []);
  useEffect(() => {
    fetch(`${baseUrl}/api/payments`).then((r) => r.json()).then(setPayments);
  }, []);

  const found = payments.filter((p) =>
    (!merchantId || p.merchantId === merchantId) &&
    (!status || p.status === status) &&
    (p.description ?? '').toLowerCase().includes(text.toLowerCase()));

  return (
    <section className="explorer">
      <h2>Payment explorer</h2>
      <div className="filters">
        <label>Merchant
          <select value={merchantId} onChange={(e) => setMerchantId(e.target.value)}>
            <option value="">All</option>
            {merchants.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label>Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {['PENDING', 'CAPTURED', 'FAILED', 'REFUNDED'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Description contains
          <input value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      </div>
      <p>{found.length} payments</p>
      <table aria-label="Payments">
        <thead><tr><th>Created</th><th>Merchant</th><th>Description</th><th>Status</th><th>Amount</th></tr></thead>
        <tbody>
          {found.map((p) => (
            <tr key={p.id}>
              <td>{new Date(p.createdAt).toLocaleString()}</td><td>{p.merchantId}</td><td>{p.description}</td>
              <td>{p.status}</td><td>${p.amount.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
