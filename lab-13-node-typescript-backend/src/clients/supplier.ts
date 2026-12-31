import { z } from 'zod';

const StockAnswer = z.object({ stock: z.number().int().min(0) });

/** The supplier accepts five requests at once from each shop; the sixth gets a 429. */
export async function fetchSupplierStock(supplierUrl: string, sku: string): Promise<number> {
  const response = await fetch(`${supplierUrl}/stock/${encodeURIComponent(sku)}`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`The supplier answered ${response.status} for ${sku}`);
  return StockAnswer.parse(await response.json()).stock;
}
