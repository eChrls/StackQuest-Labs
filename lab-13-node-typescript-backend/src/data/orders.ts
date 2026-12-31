import type { Queryable } from './products';

export interface OrderRow {
  id: number;
  customerEmail: string;
  status: string;
  totalCents: number;
  createdAt: Date;
}

export interface ItemRow {
  orderId: number;
  productId: number;
  quantity: number;
  unitPriceCents: number;
}

const ORDER = 'id, customer_email AS "customerEmail", status, total_cents AS "totalCents", created_at AS "createdAt"';
const ITEM = 'order_id AS "orderId", product_id AS "productId", quantity, unit_price_cents AS "unitPriceCents"';

export async function insertOrder(db: Queryable, customerEmail: string, totalCents: number): Promise<OrderRow> {
  const { rows } = await db.query<OrderRow>(
    `INSERT INTO orders (customer_email, total_cents) VALUES ($1, $2) RETURNING ${ORDER}`,
    [customerEmail, totalCents],
  );
  return rows[0]!;
}

export async function insertItem(db: Queryable, item: ItemRow): Promise<void> {
  await db.query('INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)', [
    item.orderId,
    item.productId,
    item.quantity,
    item.unitPriceCents,
  ]);
}

export async function findOrderRow(db: Queryable, id: number): Promise<OrderRow | undefined> {
  const { rows } = await db.query<OrderRow>(`SELECT ${ORDER} FROM orders WHERE id = $1`, [id]);
  return rows[0];
}

export async function listOrderRows(db: Queryable, limit: number, offset: number): Promise<OrderRow[]> {
  const { rows } = await db.query<OrderRow>(`SELECT ${ORDER} FROM orders ORDER BY id DESC LIMIT $1 OFFSET $2`, [limit, offset]);
  return rows;
}

export async function countOrders(db: Queryable): Promise<number> {
  const { rows } = await db.query<{ total: number }>('SELECT count(*)::int AS total FROM orders');
  return rows[0]!.total;
}

export async function itemsOfOrder(db: Queryable, orderId: number): Promise<ItemRow[]> {
  const { rows } = await db.query<ItemRow>(`SELECT ${ITEM} FROM order_items WHERE order_id = $1 ORDER BY id`, [orderId]);
  return rows;
}
