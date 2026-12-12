import type { Item, Order } from './types.ts';

/** The SQL `ORDER BY` for each order, over the `items` table. */
export const ORDER_BY: Record<Order, string> = {
  asked: 'raised_at DESC, id DESC',
  settled: 'COALESCE(settled_at, raised_at) DESC, id DESC',
};

/** The time `q` sorts by under `order`, which a list shows beside it. */
export const timeFor = (q: Pick<Item, 'raisedAt' | 'settledAt'>, order: Order) =>
  order === 'asked' ? q.raisedAt : (q.settledAt ?? q.raisedAt);

/** The same orders for items already in hand, as a comparator for `Array.prototype.sort`. */
export function compareBy(order: Order): (a: Item, b: Item) => number {
  return (a, b) => timeFor(b, order) - timeFor(a, order) || b.id - a.id;
}
