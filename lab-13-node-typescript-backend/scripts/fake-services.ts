// The mail service and the supplier, to try the API by hand: npm run fakes
// An address ending in @bounce.test makes the mail service answer 503.
import { createServer } from 'node:http';

let open = 0;
const answer = (res: import('node:http').ServerResponse, status: number, body: unknown) =>
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));

createServer(async (req, res) => {
  if (req.url === '/send') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const { to, subject } = JSON.parse(raw);
    console.log(`mail to ${to}: ${subject}`);
    return answer(res, to.endsWith('@bounce.test') ? 503 : 202, {});
  }
  if (req.url?.startsWith('/supplier/stock/')) {
    if (open >= 5) return answer(res, 429, { error: 'too many requests' });
    open += 1;
    setTimeout(() => {
      open -= 1;
      answer(res, 200, { stock: 10 });
    }, 200);
    return;
  }
  answer(res, 404, {});
}).listen(4010, () => console.log('Fake mail service and supplier on port 4010'));
