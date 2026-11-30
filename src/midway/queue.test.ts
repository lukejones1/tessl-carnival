import { describe, expect, it } from 'vitest';
import {
  createEntranceQueue,
  isAngryCustomer,
  isHearingPrice,
  isStormingOff,
  QUEUE_LENGTH,
  QUOTE_TIME,
  updateEntranceQueue,
  type EntranceQueue,
  type Queuer,
} from './queue';
import { layoutMidway, seededRandom, type MidwayMap } from './world';

/** Runs the queue for a while, calling `watch` after every step. */
function run(
  map: MidwayMap,
  queue: EntranceQueue,
  seconds: number,
  watch: (queue: EntranceQueue) => void = () => {},
) {
  const random = seededRandom(7);
  for (let t = 0; t < seconds; t += 0.05) {
    updateEntranceQueue(map, queue, 0.05, random);
    watch(queue);
  }
}

const inLine = (q: EntranceQueue) =>
  q.people.filter((p) => p.state !== 'entering' && p.state !== 'leaving');

describe('the entrance queue', () => {
  it('lines up beside the ticket booth, the window first', () => {
    const map = layoutMidway(['water-cannon']);
    const queue = createEntranceQueue(map);
    const booth = map.props.find((p) => p.kind === 'ticket-booth')!;
    expect(queue.spots).toHaveLength(QUEUE_LENGTH);
    expect(queue.spots[0].x).toBeGreaterThan(booth.x + booth.w);
    expect(queue.spots[0].x - (booth.x + booth.w)).toBeLessThan(1);
    expect(queue.spots[1].x).toBeGreaterThan(queue.spots[0].x);
  });

  it('is ridiculously long: full from the start, and reaching up the avenue to the back path', () => {
    const map = layoutMidway(['water-cannon']);
    const queue = createEntranceQueue(map);
    expect(QUEUE_LENGTH).toBeGreaterThanOrEqual(25);
    expect(inLine(queue)).toHaveLength(QUEUE_LENGTH);
    const back = queue.spots.at(-1)!;
    expect(back.y).toBeLessThan(8);
    expect(back.x).toBeGreaterThan(map.avenueX + 2);
    // Every spot is on the map, and none stands on anything.
    for (const spot of queue.spots) {
      expect(map.blocked[Math.floor(spot.y) * map.width + Math.floor(spot.x)]).toBe(false);
    }
  });

  it('only turns people away after the third customer', () => {
    expect([1, 2, 3, 4, 5, 9].map(isAngryCustomer)).toEqual([
      false,
      false,
      false,
      true,
      true,
      true,
    ]);
  });

  it('lets the first three in, then quotes the price and sends everyone else off red', () => {
    const map = layoutMidway(['water-cannon']);
    const queue = createEntranceQueue(map);
    const entered = new Set<number>();
    const quoted = new Set<number>();
    const left = new Set<number>();
    run(map, queue, 90, (q) => {
      const atWindow = q.people.filter((p) => p.state === 'paying' || p.state === 'quoted');
      expect(atWindow.length).toBeLessThanOrEqual(1);
      for (const p of atWindow) {
        expect(p.x).toBeCloseTo(q.spots[0].x);
        expect(p.y).toBeCloseTo(q.spots[0].y);
      }
      for (const p of q.people) {
        if (isHearingPrice(p)) {
          // Not red until the price has sunk in.
          expect(p.angry).toBe(false);
          quoted.add(p.customer);
        }
        if (isStormingOff(p)) {
          expect(p.angry).toBe(true);
          expect(quoted.has(p.customer)).toBe(true);
          left.add(p.customer);
        }
        if (p.state === 'entering') entered.add(p.customer);
      }
    });

    expect([...entered].sort((a, b) => a - b)).toEqual([1, 2, 3]);
    expect([...left].sort((a, b) => a - b).slice(0, 3)).toEqual([4, 5, 6]);
    expect(left.size).toBeGreaterThan(10);
  });

  it('keeps the price in the air before the customer storms off out of the gate', () => {
    const map = layoutMidway(['water-cannon']);
    const queue = createEntranceQueue(map);
    let quoted: number | undefined;
    let stormed: number | undefined;
    let last: Queuer | undefined;
    let t = 0;
    run(map, queue, 30, (q) => {
      t += 0.05;
      const fourth = q.people.find((p) => p.customer === 4);
      if (fourth && isHearingPrice(fourth)) quoted ??= t;
      if (fourth && isStormingOff(fourth)) {
        stormed ??= t;
        last = fourth;
      }
    });
    expect(quoted).toBeDefined();
    expect(stormed! - quoted!).toBeGreaterThanOrEqual(QUOTE_TIME - 0.1);
    // Gone off the bottom of the map, past the gate.
    expect(queue.people.some((p) => p.customer === 4)).toBe(false);
    expect(last!.y).toBeGreaterThan(map.height);
  });

  it('stays full, never grows past its spots, and clears people once they are gone', () => {
    const map = layoutMidway(['water-cannon']);
    const queue = createEntranceQueue(map);
    let t = 0;
    run(map, queue, 300, (q) => {
      t += 0.05;
      expect(inLine(q).length).toBeLessThanOrEqual(QUEUE_LENGTH);
      if (t > 10) expect(inLine(q).length).toBeGreaterThan(QUEUE_LENGTH - 5);
      expect(q.people.length).toBeLessThan(QUEUE_LENGTH * 2);
    });
  });

  it('walks newcomers in round the bends of the line, not across the midway', () => {
    const map = layoutMidway(['water-cannon']);
    const queue = createEntranceQueue(map);
    const lane = queue.bends[0].x;
    run(map, queue, 60, (q) => {
      for (const p of inLine(q)) {
        // Below the back path, everyone is on the line's lane or by the window.
        if (p.y > queue.bends[1].y + 0.01 && p.y < queue.spots[0].y - 0.01)
          expect(Math.abs(p.x - lane)).toBeLessThan(0.8);
      }
    });
  });
});
