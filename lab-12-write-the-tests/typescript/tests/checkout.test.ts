// Your tests. Add as many as you need, here or in new *.test.ts files of this folder.
import { describe, expect, it } from 'vitest';
import { priceCart } from '../src/checkout';

const TODAY = '2026-03-10';
const line = (unitPrice: number, quantity = 1, sku = 'A') => ({ sku, unitPrice, quantity });

describe('priceCart', () => {
  it('adds shipping to a small order', () => {
    expect(priceCart([line(1000, 2)], TODAY)).toEqual({ subtotal: 2000, discount: 0, shipping: 499, total: 2499 });
  });

  // TODO: add the tests that are missing.
});
