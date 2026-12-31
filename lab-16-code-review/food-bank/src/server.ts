import pg from 'pg';
import { createApp } from './app.ts';
import { httpMailer } from './mailer.ts';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const mailer = httpMailer(process.env.MAIL_URL ?? 'http://localhost:9025/send');
createApp({ pool, mailer }).listen(Number(process.env.PORT ?? 3000));
