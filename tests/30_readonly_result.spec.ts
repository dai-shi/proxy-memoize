import { describe, expect, it } from 'vitest';
import { memoize } from 'proxy-memoize';

describe('read-only properties in the result', () => {
  type State = { a: { v: number }; b: { v: number } };
  const state: State = { a: { v: 1 }, b: { v: 2 } };

  it('should not throw for a frozen result', () => {
    const fn = memoize((s: State) => Object.freeze({ a: s.a }));
    const result = fn(state);
    expect(Object.isFrozen(result)).toBe(true);
    expect(result.a.v).toBe(1);
  });

  it('should not throw for a frozen array result', () => {
    const fn = memoize((s: State) => Object.freeze([s.a, s.b]));
    const result = fn(state);
    expect(result.map((x) => x.v)).toEqual([1, 2]);
  });

  it('should not throw for a getter-only property in the result', () => {
    const fn = memoize((s: State) => ({
      get a() {
        return s.a;
      },
    }));
    expect(fn(state).a.v).toBe(1);
  });

  it('should unwrap the writable siblings of a nested frozen object', () => {
    const fn = memoize((s: State) => ({
      x: s.a,
      y: Object.freeze({ b: s.b }),
    }));
    const result = fn(state);
    expect(result.x).toBe(state.a);
    expect(result.y.b.v).toBe(2);
  });

  it('should reuse the cache and recompute when the state changes', () => {
    const fn = memoize((s: State) => Object.freeze({ a: s.a }));
    const first = fn(state);
    expect(first.a.v).toBe(1);
    expect(fn({ ...state, b: { v: 4 } })).toBe(first);
    const next = fn({ ...state, a: { v: 3 } });
    expect(next).not.toBe(first);
    expect(next.a.v).toBe(3);
  });

  it('should not reuse a stale result after reading the frozen result', () => {
    type Deep = { a: { v: number; n: { x: number } } };
    const fn = memoize((s: Deep) => Object.freeze({ a: s.a }));
    const first = fn({ a: { v: 1, n: { x: 1 } } });
    // reading through the proxy left in the frozen result after the call
    expect(first.a.v).toBe(1);
    expect(first.a.n.x).toBe(1);
    const nextState = { a: { v: 1, n: { x: 1 } } };
    const next = fn(nextState);
    expect(next).not.toBe(first);
    expect(next.a.v).toBe(1);
  });

  it('should not reuse a stale result after reading a getter-only property', () => {
    type Deep = { a: { v: number; n: { x: number } } };
    const fn = memoize((s: Deep) => ({
      get a() {
        return s.a;
      },
    }));
    const first = fn({ a: { v: 1, n: { x: 1 } } });
    expect(first.a.v).toBe(1);
    expect(first.a.n.x).toBe(1);
    const next = fn({ a: { v: 1, n: { x: 1 } } });
    expect(next).not.toBe(first);
  });
});
