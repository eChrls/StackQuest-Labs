import express, { type ErrorRequestHandler, type RequestHandler } from 'express';
import type pg from 'pg';
import { z } from 'zod';
import { HttpError } from './errors.ts';
import type { Mailer } from './mailer.ts';
import { createShift, listShifts } from './shifts.ts';

const NewShift = z.object({ place: z.string().min(1), startsAt: z.iso.datetime(), capacity: z.int().min(1) });

/** The gateway has already checked who calls: it sends x-volunteer-id and x-role, and removes them if a client does. */
const coordinator: RequestHandler = (req, _res, next) => next(req.get('x-role') === 'coordinator' ? undefined : new HttpError(403, 'Only for coordinators'));

export function createApp({ pool }: { pool: pg.Pool; mailer: Mailer }) {
  const app = express();
  app.use(express.json());

  app.get('/shifts', async (_req, res) => {
    res.json(await listShifts(pool));
  });

  app.post('/shifts', coordinator, async (req, res) => {
    res.status(201).json(await createShift(pool, NewShift.parse(req.body)));
  });

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof HttpError) res.status(error.status).json({ error: error.message });
    else if (error instanceof z.ZodError) res.status(400).json({ error: z.prettifyError(error) });
    else {
      console.error(error);
      res.status(500).json({ error: 'Internal error' });
    }
  };
  app.use(onError);
  return app;
}
