import { Router } from 'express';
import type { AppDeps } from '../app';
import { sendConfirmation } from '../services/confirmations';
import { createOrder, getOrder, listOrders } from '../services/orders';
import { CreateOrder, Id, OrderListQuery } from '../validation';

export function orderRoutes({ pool, mailUrl }: AppDeps): Router {
  const router = Router();

  router.post('/', async (req, res) => {
    const order = await createOrder(pool, CreateOrder.parse(req.body));
    try {
      // The customer must not wait for the e-mail.
      sendConfirmation(mailUrl, order);
    } catch (error) {
      console.error(`Confirmation for order ${order.id} failed:`, error);
    }
    res.status(201).location(`/api/orders/${order.id}`).json(order);
  });

  router.get('/', async (req, res) => {
    const { page, pageSize } = OrderListQuery.parse(req.query);
    res.json(await listOrders(pool, page, pageSize));
  });

  router.get('/:id', async (req, res) => {
    res.json(await getOrder(pool, Id.parse(req.params.id)));
  });

  return router;
}
