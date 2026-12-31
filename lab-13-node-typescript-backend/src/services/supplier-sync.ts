import type pg from 'pg';
import { fetchSupplierStock } from '../clients/supplier';
import { allProducts, setStock } from '../data/products';
import { HttpError } from '../errors';

export interface SyncResult {
  updated: number;
  /** SKUs that could not be updated. */
  failed: string[];
}

export async function syncStock(pool: pg.Pool, supplierUrl: string): Promise<SyncResult> {
  const products = await allProducts(pool);
  try {
    await Promise.all(
      products.map(async (product) => {
        const stock = await fetchSupplierStock(supplierUrl, product.sku);
        await setStock(pool, product.id, stock);
      }),
    );
  } catch (error) {
    console.error('Supplier sync failed:', (error as Error).message);
    throw new HttpError(502, 'supplier_unavailable', 'The supplier could not be reached');
  }
  return { updated: products.length, failed: [] };
}
