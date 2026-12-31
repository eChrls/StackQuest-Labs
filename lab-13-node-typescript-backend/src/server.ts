import { createApp } from './app';
import { loadConfig } from './config';
import { createPool } from './db';

const config = loadConfig();
const pool = createPool(config.DATABASE_URL);
const app = createApp({ pool, mailUrl: config.MAIL_URL, supplierUrl: config.SUPPLIER_URL });

const server = app.listen(config.PORT, () => console.log(`Shop API listening on port ${config.PORT}`));
server.on('error', (error) => {
  console.error(error);
  process.exit(1);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received, stopping');
  pool.end();
  process.exit(0);
});
