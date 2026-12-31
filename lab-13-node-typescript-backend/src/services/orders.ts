import type pg from 'pg';
import { countOrders, findOrderRow, insertItem, insertOrder, itemsOfOrder, listOrderRows, type OrderRow } from '../data/orders';
import { findProduct, takeStock, type Queryable } from '../data/products';
import { HttpError, notFound } from '../errors';
import type { CreateOrderInput } from '../validation';

export interface OrderItem {
  productId: number;
  name: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Order extends OrderRow {
  items: OrderItem[];
}

async function withItems(db: Queryable, order: OrderRow): Promise<Order> {
  const items: OrderItem[] = [];
  for (const row of await itemsOfOrder(db, order.id)) {
    const product = await findProduct(db, row.productId);
    items.push({ productId: row.productId, name: product!.name, quantity: row.quantity, unitPriceCents: row.unitPriceCents });
  }
  return { ...order, items };
}

export async function createOrder(pool: pg.Pool, input: CreateOrderInput): Promise<Order> {
  const client = await pool.connect();
  await client.query('BEGIN');

  const lines = [];
  for (const { productId, quantity } of input.items) {
    const product = await findProduct(client, productId);
    if (!product) throw notFound(`Product ${productId}`);
    if (product.stock < quantity) throw new HttpError(409, 'out_of_stock', `Not enough stock of ${product.sku}`);
    await takeStock(client, productId, quantity);
    lines.push({ productId, quantity, unitPriceCents: product.priceCents });
  }

  const total = lines.reduce((sum, line) => sum + line.quantity * line.unitPriceCents, 0);
  const order = await insertOrder(client, input.customerEmail, total);
  for (const line of lines) await insertItem(client, { orderId: order.id, ...line });

  await client.query('COMMIT');
  client.release();
  return getOrder(pool, order.id);
}

export async function getOrder(db: Queryable, id: number): Promise<Order> {
  const order = await findOrderRow(db, id);
  if (!order) throw notFound(`Order ${id}`);
  return withItems(db, order);
}

export async function listOrders(db: Queryable, page: number, pageSize: number) {
  const rows = await listOrderRows(db, pageSize, (page - 1) * pageSize);
  const data: Order[] = [];
  for (const row of rows) data.push(await withItems(db, row));
  return { data, page, pageSize, total: await countOrders(db) };
}
