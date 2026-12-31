/** The same rules, written another way: validation first, then one step per rule. */
export interface Line {
  sku: string;
  unitPrice: number;
  quantity: number;
}

export interface Coupon {
  percent: number;
  minimum: number;
  expires: string;
}

export interface Price {
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const share = (cents: number, percent: number) => Math.floor((cents * percent + 50) / 100);

export function priceCart(lines: Line[], today: string, coupon?: Coupon): Price {
  const bad = lines.find(({ quantity }) => quantity < 1 || quantity % 1 !== 0);
  if (bad) throw new Error(`cannot price ${bad.quantity} units`);
  if (!lines.length) return { subtotal: 0, discount: 0, shipping: 0, total: 0 };

  const amounts = lines.map((l) => ({ amount: l.quantity * l.unitPrice, bulk: l.quantity > 9 }));
  const subtotal = sum(amounts.map((a) => a.amount));
  const bulk = sum(amounts.filter((a) => a.bulk).map((a) => share(a.amount, 10)));
  const usable = coupon !== undefined && coupon.expires.localeCompare(today) >= 0 && subtotal - bulk >= coupon.minimum;
  const discount = bulk + (usable ? share(subtotal - bulk, coupon.percent) : 0);
  const shipping = subtotal - discount < 5000 ? 499 : 0;
  return { subtotal, discount, shipping, total: subtotal - discount + shipping };
}
