import { describe, expect, it } from 'vitest';
import {
  ANGRY_TIME,
  createEntranceQueue,
  isAngryCustomer,
  isSwearing,
  QUEUE_LENGTH,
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

  it('only gets angry after the third customer', () => {
    expect([1, 2, 3, 4, 5, 9].map(isAngryCustomer)).toEqual([
      false,
      false,
      false,
      true,
      true,
      true,
    ]);
  });

  it('lets people in one at a time, and the fourth one on swears at the price', () => {
    const map = layoutMidway(['water-cannon']);
    const queue = createEntranceQueue(map);
    const paid: Queuer[] = [];
    const swore = new Set<number>();
    run(map, queue, 90, (q) => {
      const paying = q.people.filter((p) => p.state === 'paying');
      expect(paying.length).toBeLessThanOrEqual(1);
      for (const p of paying) {
        expect(p.x).toBeCloseTo(q.spots[0].x);
        expect(p.y).toBeCloseTo(q.spots[0].y);
      }
      for (const p of q.people) {
        if (isSwearing(p)) swore.add(p.customer);
        if (p.state === 'entering' && !paid.includes(p)) paid.push(p);
      }
    });

    expect(paid.length).toBeGreaterThan(5);
    expect(paid.map((p) => p.customer)).toEqual(paid.map((_, i) => i + 1));
    expect(paid.map((p) => p.angry)).toEqual(paid.map((_, i) => i >= 3));
    expect([...swore].sort((a, b) => a - b).slice(0, 3)).toEqual([4, 5, 6]);
  });

  it('keeps an angry customer at the window while they swear', () => {
    const map = layoutMidway(['water-cannon']);
    const queue = createEntranceQueue(map);
    let started: number | undefined;
    let ended: number | undefined;
    let t = 0;
    run(map, queue, 90, (q) => {
      t += 0.05;
      const fourth = q.people.find((p) => p.customer === 4);
      if (fourth && isSwearing(fourth)) started ??= t;
      if (started !== undefined && fourth?.state === 'entering') ended ??= t;
    });
    expect(started).toBeDefined();
    expect(ended! - started!).toBeGreaterThanOrEqual(ANGRY_TIME - 0.1);
  });

  it('never lets the line grow past its spots, and clears people once they are inside', () => {
    const map = layoutMidway(['water-cannon']);
    const queue = createEntranceQueue(map);
    run(map, queue, 300, (q) => {
      expect(q.people.filter((p) => p.state !== 'entering').length).toBeLessThanOrEqual(
        QUEUE_LENGTH,
      );
      expect(q.people.length).toBeLessThan(QUEUE_LENGTH * 3);
    });
  });
});
