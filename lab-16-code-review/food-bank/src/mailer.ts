/** Sends one email. It rejects when the provider does not accept it. */
export interface Mailer {
  send(to: string, subject: string): Promise<void>;
}

export function httpMailer(url: string): Mailer {
  return {
    async send(to, subject) {
      const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to, subject }), signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(`The mail provider answered ${res.status}`);
    },
  };
}
