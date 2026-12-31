import { z } from 'zod';

export const Id = z.coerce.number().int().positive();

export const CreateOrder = z.object({
  customerEmail: z.email(),
  items: z
    .array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().min(1).max(100) }))
    .min(1)
    .max(50),
});
export type CreateOrderInput = z.infer<typeof CreateOrder>;

export const OrderListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const ProductQuery = z.object({
  q: z.string().optional(),
  inStock: z.coerce.boolean().optional(),
  limit: z.coerce.number().default(20),
  offset: z.coerce.number().default(0),
});
