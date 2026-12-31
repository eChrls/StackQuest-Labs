import type pg from 'pg';

export type Queryable = pg.Pool | pg.PoolClient;

export interface Product {
  id: number;
  sku: string;
  name: string;
  tag: string;
  priceCents: number;
  stock: number;
}

const COLUMNS = 'id, sku, name, tag, price_cents AS "priceCents", stock';

export interface ProductFilters {
  q?: string;
  tag?: string;
  inStock?: boolean;
  limit: number;
  offset: number;
}

export async function findProducts(db: Queryable, filters: ProductFilters): Promise<Product[]> {
  const { rows } = await db.query<Product>(
    `SELECT ${COLUMNS} FROM products
     WHERE ($1::text IS NULL OR name ILIKE '%' || $1 || '%')
       AND ($2::text IS NULL OR tag = $2)
       AND ($3::boolean IS NULL OR (stock > 0) = $3)
     ORDER BY id LIMIT $4 OFFSET $5`,
    [filters.q ?? null, filters.tag ?? null, filters.inStock ?? null, filters.limit, filters.offset],
  );
  return rows;
}

export async function findProduct(db: Queryable, id: number): Promise<Product | undefined> {
  const { rows } = await db.query<Product>(`SELECT ${COLUMNS} FROM products WHERE id = $1`, [id]);
  return rows[0];
}

export async function allProducts(db: Queryable): Promise<Product[]> {
  const { rows } = await db.query<Product>(`SELECT ${COLUMNS} FROM products ORDER BY id`);
  return rows;
}

export async function takeStock(db: Queryable, id: number, quantity: number): Promise<void> {
  await db.query('UPDATE products SET stock = stock - $2 WHERE id = $1', [id, quantity]);
}

export async function setStock(db: Queryable, id: number, stock: number): Promise<void> {
  await db.query('UPDATE products SET stock = $2 WHERE id = $1', [id, stock]);
}
