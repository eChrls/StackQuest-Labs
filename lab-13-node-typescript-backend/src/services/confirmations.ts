import { sendEmail } from '../clients/mailer';
import type { Order } from './orders';

export async function sendConfirmation(mailUrl: string, order: Order): Promise<void> {
  const lines = order.items.map((item) => `${item.quantity} x ${item.name}`).join('\n');
  await sendEmail(mailUrl, {
    to: order.customerEmail,
    subject: `Your order ${order.id}`,
    body: `We have received your order:\n${lines}`,
  });
}
