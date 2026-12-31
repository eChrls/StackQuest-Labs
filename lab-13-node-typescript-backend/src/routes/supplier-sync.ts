import { Router } from 'express';
import type { AppDeps } from '../app';
import { syncStock } from '../services/supplier-sync';

export function supplierSyncRoutes({ pool, supplierUrl }: AppDeps): Router {
  const router = Router();

  router.post('/', async (_req, res) => {
    res.json(await syncStock(pool, supplierUrl));
  });

  return router;
}
