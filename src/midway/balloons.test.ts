import { describe, expect, it } from 'vitest';
import {
  balloonAt,
  balloonKey,
  bunchBalloon,
  isPopped,
  POP_LIFETIME,
  REGROW_TIME,
  updatePops,
  type Floater,
  type Pop,
} from './balloons';
import type { Prop } from './world';

const stand: Prop = { kind: 'balloons', x: 4, y: 6, w: 1, h: 1, variant: 0 };
const bench: Prop = { kind: 'bench', x: 4, y: 6, w: 1, h: 1, variant: 0 };

describe('balloonAt', () => {
  it('finds the stand balloon under a tap', () => {
    const center = bunchBalloon(stand, 1, 2);
    const hit = balloonAt(center, [stand], [], new Map(), 2);
    expect(hit).toMatchObject({ kind: 'bunch', prop: stand, index: 1 });
  });

  it('misses when the tap is away from every balloon', () => {
    const center = bunchBalloon(stand, 0, 0);
    expect(balloonAt({ x: center.x, y: center.y + 40 }, [stand], [], new Map(), 0)).toBeUndefined();
  });

  it('only pops balloons, not other scenery', () => {
    const center = bunchBalloon(stand, 0, 0);
    expect(balloonAt(center, [bench], [], new Map(), 0)).toBeUndefined();
  });

  it('skips a balloon that has already popped', () => {
    const center = bunchBalloon(stand, 1, 3);
    const popped = new Map([[balloonKey(stand, 1), 2]]);
    expect(balloonAt(center, [stand], [], popped, 3)).toBeUndefined();
  });

  it('finds a drifting balloon, ahead of the stands', () => {
    const center = bunchBalloon(stand, 1, 0);
    const floater: Floater = { x: center.x, y: center.y, age: 0, color: 'red' };
    expect(balloonAt(center, [stand], [floater], new Map(), 0)).toMatchObject({
      kind: 'floater',
      index: 0,
    });
  });
});

describe('isPopped', () => {
  it('brings a popped balloon back after a while', () => {
    const popped = new Map([['a', 10]]);
    expect(isPopped(popped, 'a', 10 + REGROW_TIME / 2)).toBe(true);
    expect(isPopped(popped, 'a', 10 + REGROW_TIME)).toBe(false);
    expect(isPopped(popped, 'b', 10)).toBe(false);
  });
});

describe('updatePops', () => {
  it('ages bursts and drops them once they fade', () => {
    const pops: Pop[] = [
      { x: 0, y: 0, age: 0, color: 'red' },
      { x: 0, y: 0, age: POP_LIFETIME - 0.01, color: 'red' },
    ];
    updatePops(pops, 0.05);
    expect(pops).toHaveLength(1);
    expect(pops[0].age).toBeCloseTo(0.05);
  });
});
