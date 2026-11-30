/**
 * Balloons on the midway you can tap to pop: where each one sits, whether a
 * tap hits it, and the bursts left behind. Plain functions with no canvas or
 * DOM, so Vitest can run them.
 *
 * Positions are in world pixels, the same space `toScreen` returns.
 */

import { toScreen, type Point, type Prop } from './world';

/** How many balloons each balloon stand holds. */
export const BUNCH_SIZE = 3;
/** A balloon's half width and half height. */
export const BALLOON_RX = 5;
export const BALLOON_RY = 6.5;
/** Extra room around a balloon that still counts as a tap on it. */
const TAP_SLACK = 2;
/** How long a burst stays on screen, in seconds. */
export const POP_LIFETIME = 0.35;
/** How long a stand waits before tying a new balloon on, in seconds. */
export const REGROW_TIME = 8;

/** A balloon let go of, drifting up into the sky. */
export interface Floater {
  x: number;
  y: number;
  age: number;
  color: string;
}

/** What's left of a balloon for a moment after it pops. */
export interface Pop {
  x: number;
  y: number;
  age: number;
  color: string;
}

/** Where the balloon at `index` on a stand floats at time `t`. */
export function bunchBalloon(prop: Prop, index: number, t: number): Point {
  const c = toScreen(prop.x + 0.5, prop.y + 0.5);
  const bob = Math.sin(t * 1.8 + index + prop.x) * 1.5;
  return { x: c.x - 6 + index * 6, y: c.y - 40 - (index === 1 ? 7 : 0) + bob };
}

/** Where a drifting balloon is now, swaying as it rises. */
export function floaterCenter(f: Floater): Point {
  return { x: f.x + Math.sin(f.age * 2) * 3, y: f.y };
}

/** Whether a tap at `point` lands on the balloon centred at `center`. */
export function hitsBalloon(point: Point, center: Point): boolean {
  const dx = (point.x - center.x) / (BALLOON_RX + TAP_SLACK);
  const dy = (point.y - center.y) / (BALLOON_RY + TAP_SLACK);
  return dx * dx + dy * dy <= 1;
}

/** A key for one balloon on one stand, for tracking which have popped. */
export function balloonKey(prop: Prop, index: number): string {
  return `${prop.x},${prop.y},${index}`;
}

/** Whether a stand's balloon is gone, given when each one popped. */
export function isPopped(popped: ReadonlyMap<string, number>, key: string, t: number): boolean {
  const at = popped.get(key);
  return at !== undefined && t - at < REGROW_TIME;
}

export type BalloonHit =
  | { kind: 'floater'; index: number; center: Point }
  | { kind: 'bunch'; prop: Prop; index: number; center: Point };

/**
 * The balloon a tap at `point` lands on, if any. Drifting balloons fly over
 * everything, so they come first; then the nearest stand's balloons, front
 * to back.
 */
export function balloonAt(
  point: Point,
  props: readonly Prop[],
  floaters: readonly Floater[],
  popped: ReadonlyMap<string, number>,
  t: number,
): BalloonHit | undefined {
  for (let i = floaters.length - 1; i >= 0; i--) {
    const center = floaterCenter(floaters[i]);
    if (hitsBalloon(point, center)) return { kind: 'floater', index: i, center };
  }
  const stands = props
    .filter((prop) => prop.kind === 'balloons')
    .sort((a, b) => b.x + b.y - (a.x + a.y));
  for (const prop of stands) {
    for (let index = 0; index < BUNCH_SIZE; index++) {
      if (isPopped(popped, balloonKey(prop, index), t)) continue;
      const center = bunchBalloon(prop, index, t);
      if (hitsBalloon(point, center)) return { kind: 'bunch', prop, index, center };
    }
  }
  return undefined;
}

/** Ages each burst, and drops the ones that have faded. */
export function updatePops(pops: Pop[], dt: number) {
  for (const pop of pops) pop.age += dt;
  pops.splice(0, pops.length, ...pops.filter((pop) => pop.age < POP_LIFETIME));
}
