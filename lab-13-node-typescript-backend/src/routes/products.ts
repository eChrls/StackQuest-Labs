import { Router } from 'express';
import type { AppDeps } from '../app';
import { findProduct, findProducts } from '../data/products';
import { notFound } from '../errors';
import { Id, ProductQuery } from '../validation';

export function productRoutes({ pool }: AppDeps): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const filters = ProductQuery.parse(req.query);
    // Tags are stored in lower case.
    const tag = (req.query.tag as string | undefined)?.toLowerCase();
    const data = await findProducts(pool, { ...filters, tag });
    res.json({ data, limit: filters.limit, offset: filters.offset });
  });

  router.get('/:id', async (req, res) => {
    const product = await findProduct(pool, Id.parse(req.params.id));
    if (!product) throw notFound('The product');
    res.json(product);
  });

  return router;
}
