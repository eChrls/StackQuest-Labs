import express, { type Express } from 'express';
import type pg from 'pg';
import { errorHandler } from './middleware/error-handler';
import { orderRoutes } from './routes/orders';
import { productRoutes } from './routes/products';
import { supplierSyncRoutes } from './routes/supplier-sync';

export interface AppDeps {
  pool: pg.Pool;
  mailUrl: string;
  supplierUrl: string;
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.get('/health', (_req, res) => void res.json({ status: 'ok' }));
  app.use('/api/products', productRoutes(deps));
  app.use('/api/orders', orderRoutes(deps));
  app.use('/api/supplier-sync', supplierSyncRoutes(deps));
  app.use((_req, res) => void res.status(404).json({ error: 'not_found' }));
  app.use(errorHandler);
  return app;
}
