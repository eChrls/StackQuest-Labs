/** The price of a shopping cart. All amounts are integer cents. The rules are in the statement. */
export interface Line {
  sku: string;
  unitPrice: number;
  quantity: number;
}

export interface Coupon {
  percent: number;
  /** Smallest amount, after line discounts, that the coupon accepts. */
  minimum: number;
  /** Last day it can be used, as YYYY-MM-DD. */
  expires: string;
}

export interface Price {
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}

const BULK_UNITS = 10;
const BULK_PERCENT = 10;
const SHIPPING = 499;
const FREE_SHIPPING_FROM = 5000;

const percentOf = (amount: number, percent: number) => Math.round((amount * percent) / 100);

export function priceCart(lines: Line[], today: string, coupon?: Coupon): Price {
  let subtotal = 0;
  let discount = 0;
  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new RangeError(`invalid quantity for ${line.sku}`);
    }
    const amount = line.unitPrice * line.quantity;
    subtotal += amount;
    if (line.quantity >= BULK_UNITS) discount += percentOf(amount, BULK_PERCENT);
  }

  const afterLines = subtotal - discount;
  if (coupon && today <= coupon.expires && afterLines >= coupon.minimum) {
    discount += percentOf(afterLines, coupon.percent);
  }

  const goods = subtotal - discount;
  const shipping = lines.length === 0 || goods >= FREE_SHIPPING_FROM ? 0 : SHIPPING;
  return { subtotal, discount, shipping, total: goods + shipping };
}
