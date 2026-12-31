export interface Email {
  to: string;
  subject: string;
  body: string;
}

/** The e-mail provider of the shop. It is another company's server: it can be slow or down. */
export async function sendEmail(mailUrl: string, email: Email): Promise<void> {
  const response = await fetch(`${mailUrl}/send`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(email),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`The mail service answered ${response.status}`);
}
