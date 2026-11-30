import { describe, expect, it } from 'vitest';
import {
  CASTS,
  CATCH_RADIUS,
  DROP_TIME,
  DUCK_VALUES,
  HOOK_LANE_Y,
  LOOP_LENGTH,
  STREAM,
  cast,
  createState,
  duckUnderHook,
  pointOnStream,
  step,
  type HookADuckState,
} from './game';

/** The loop position of the point on the near lane at `x`. */
function nearLanePos(x: number): number {
  const straight = STREAM.right - STREAM.left;
  return straight + Math.PI * STREAM.radius + (STREAM.right - x);
}

/** A state with one duck, sitting on the near lane at `x`. */
function stateWithDuckAt(x: number, value = 5): HookADuckState {
  const state = createState();
  state.ducks = [{ pos: nearLanePos(x), value, caught: false }];
  return state;
}

/** Lowers the hook at `x` and lands it, without moving the ducks. */
function castAndLand(state: HookADuckState, x: number) {
  cast(state, x);
  state.hook.depth = 1;
  step(state, 0);
}

describe('hook a duck', () => {
  it('starts with every cast left, no score and a duck for every number', () => {
    const state = createState();
    expect(state.casts).toBe(CASTS);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.ducks.map((d) => d.value)).toEqual([...DUCK_VALUES]);
    expect(state.hook.motion).toBe('up');
  });

  it('floats the ducks round a closed loop', () => {
    const start = pointOnStream(0);
    const end = pointOnStream(LOOP_LENGTH);
    expect(end.x).toBeCloseTo(start.x);
    expect(end.y).toBeCloseTo(start.y);
    const near = pointOnStream(nearLanePos(400));
    expect(near.x).toBeCloseTo(400);
    expect(near.y).toBe(HOOK_LANE_Y);
  });

  it('moves the ducks along the stream', () => {
    const state = createState();
    const before = state.ducks[0].pos;
    step(state, 0.5);
    expect(state.ducks[0].pos).toBeGreaterThan(before);
  });

  it('uses one cast to lower the hook', () => {
    const state = createState();
    expect(cast(state, 400)).toBe(true);
    expect(state.casts).toBe(CASTS - 1);
    expect(state.hook.motion).toBe('lowering');
    expect(state.hook.x).toBe(400);
  });

  it('cannot cast again while the hook is in the water', () => {
    const state = createState();
    cast(state, 400);
    expect(cast(state, 400)).toBe(false);
    expect(state.casts).toBe(CASTS - 1);
  });

  it('keeps the hook over the near lane', () => {
    const state = createState();
    cast(state, 0);
    expect(state.hook.x).toBe(STREAM.left);
  });

  it('scores the number on the duck the hook lands on', () => {
    const state = stateWithDuckAt(400, 10);
    castAndLand(state, 400);
    expect(state.score).toBe(10);
    expect(state.lastCatch).toBe(10);
    expect(state.hook.duck).toBe(state.ducks[0]);
    expect(state.hook.motion).toBe('raising');
  });

  it('scores nothing when the hook misses', () => {
    const state = stateWithDuckAt(400);
    castAndLand(state, 400 + CATCH_RADIUS + 10);
    expect(state.score).toBe(0);
    expect(state.lastCatch).toBe(0);
    expect(state.hook.duck).toBeNull();
  });

  it('only catches ducks on the near lane', () => {
    const state = createState();
    state.ducks = [{ pos: 400 - STREAM.left, value: 5, caught: false }];
    expect(pointOnStream(state.ducks[0].pos).y).toBeLessThan(HOOK_LANE_Y);
    expect(duckUnderHook(state, 400)).toBeNull();
  });

  it('holds a hooked duck still, then puts it back once the hook is up', () => {
    const state = stateWithDuckAt(400);
    castAndLand(state, 400);
    const pos = state.ducks[0].pos;
    step(state, DROP_TIME / 2);
    expect(state.ducks[0].pos).toBe(pos);
    step(state, DROP_TIME);
    expect(state.hook.motion).toBe('up');
    expect(state.hook.duck).toBeNull();
    expect(state.ducks[0].caught).toBe(false);
  });

  it('ends the round once the last cast is back up', () => {
    const state = createState();
    state.casts = 1;
    cast(state, 400);
    step(state, DROP_TIME);
    expect(state.phase).toBe('playing');
    step(state, DROP_TIME);
    expect(state.phase).toBe('over');
    expect(cast(state, 400)).toBe(false);
  });
});
