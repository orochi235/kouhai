import { describe, expect, it } from 'vitest';
import { landingFor } from './selection.ts';

const order = ['a', 'b', 'c', 'd'];

describe('landingFor', () => {
  it('lands on the row below the removed ones', () => {
    expect(landingFor(order, new Set(['b']))).toBe('c');
    expect(landingFor(order, new Set(['a', 'c']))).toBe('d');
  });

  it('lands on the nearest row above when the last rows go, not the top', () => {
    expect(landingFor(order, new Set(['d']))).toBe('c');
    expect(landingFor(order, new Set(['b', 'd']))).toBe('c');
  });

  it('lands nowhere when every row goes', () => {
    expect(landingFor(order, new Set(order))).toBeNull();
  });
});
