import type { Item, Order } from './types.ts';

/** The SQL `ORDER BY` for each order, over the `items` table. */
export const ORDER_BY: Record<Order, string> = {
  asked: 'raised_at DESC, id DESC',
  settled: 'COALESCE(settled_at, raised_at) DESC, id DESC',
};

/** The same orders for items already in hand, as a comparator for `Array.prototype.sort`. */
export function compareBy(order: Order): (a: Item, b: Item) => number {
  const at = order === 'asked' ? (q: Item) => q.raisedAt : (q: Item) => q.settledAt ?? q.raisedAt;
  return (a, b) => at(b) - at(a) || b.id - a.id;
}
