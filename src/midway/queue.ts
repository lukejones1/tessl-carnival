/**
 * The queue at the ticket booth by the gate. It is ridiculously long: it runs
 * from the window out through the gate, then waits outside the hedge, along
 * the bottom left of the carnival and back again. People walk up from outside,
 * join the back, and reach the window one at a time. The first three pay and
 * go in. Everyone after that hears the price, turns red and storms back out
 * of the gate. Plain functions with no canvas or DOM, so Vitest can run them.
 */

import {
  createWalker,
  findPath,
  followPath,
  VISITOR_SPEED,
  type MidwayMap,
  type Point,
  type Walker,
} from './world';

/** How many people pay calmly before the price starts sending people away. */
export const CALM_CUSTOMERS = 3;
/** How many people fit in the line, the one at the window included. */
export const QUEUE_LENGTH = 30;
/** What the cashier says a ticket costs. */
export const TICKET_PRICE = '£250';
/** Seconds a calm customer takes to pay. */
export const PAY_TIME = 1.5;
/** Seconds the cashier's price hangs in the air before the customer storms off. */
export const QUOTE_TIME = 2;
/** Seconds between new arrivals at the gate, before a little randomness. */
export const ARRIVAL_GAP = 0.6;
const SPOT_SPACING = 0.75;

export type QueuerState = 'queuing' | 'paying' | 'quoted' | 'entering' | 'leaving';

export interface Queuer extends Walker {
  /** Which customer this is, counting from 1. */
  customer: number;
  state: QueuerState;
  /** True once they've heard the price and lost their temper. */
  angry: boolean;
  /** Seconds left at the window. */
  timer: number;
  look: number;
}

export interface EntranceQueue {
  /** Where people stand, the window first. */
  spots: Point[];
  /** Where people appear, outside the hedge beyond the back of the line. */
  arrival: Point;
  /** The way angry people storm off: out through the gate, away from the line. They vanish at its end. */
  exit: Point[];
  /** Where paid people head: the big top's door. They vanish inside. */
  inside: Point;
  people: Queuer[];
  arrivals: number;
  nextArrival: number;
}

/** Whether a customer finds the price outrageous. */
export function isAngryCustomer(customer: number): boolean {
  return customer > CALM_CUSTOMERS;
}

/** The points `spacing` apart along a line through `corners`, from its start. */
function along(corners: Point[], spacing: number, count: number) {
  const spots: Point[] = [];
  let segment = 0;
  let start = 0;
  for (let i = 0; i < count; i++) {
    const d = i * spacing;
    let a = corners[segment];
    let b = corners[segment + 1];
    let length = Math.hypot(b.x - a.x, b.y - a.y);
    while (d > start + length && segment < corners.length - 2) {
      start += length;
      segment++;
      a = corners[segment];
      b = corners[segment + 1];
      length = Math.hypot(b.x - a.x, b.y - a.y);
    }
    const f = Math.min(1, (d - start) / length);
    spots.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  }
  return spots;
}

/** A walker standing in the line, as if they'd been waiting all along. */
function newcomer(queue: EntranceQueue, at: Point): Queuer {
  queue.arrivals++;
  return {
    ...createWalker(at),
    customer: queue.arrivals,
    state: 'queuing',
    angry: false,
    timer: 0,
    look: queue.arrivals + 3,
  };
}

/**
 * Sets up the queue at the map's ticket booth, already full: the line is
 * there before anyone looks.
 */
export function createEntranceQueue(map: MidwayMap): EntranceQueue {
  const booth = map.props.find((p) => p.kind === 'ticket-booth');
  if (!booth) throw new Error('The midway has no ticket booth');
  // The window is on the booth's right-hand side, facing down the line. The
  // line runs out through the left of the gate, along the outside of the hedge
  // to the bottom-left corner, then doubles back a row further out.
  const front = { x: booth.x + booth.w + 0.4, y: booth.y + 0.4 };
  const lane = map.avenueX + 0.4;
  const near = map.height + 0.9;
  const far = near + 1.2;
  const corners = [
    front,
    { x: lane, y: front.y },
    { x: lane, y: near },
    { x: 1, y: near },
    { x: 1, y: far },
    { x: map.avenueX - 1, y: far },
  ];
  const spots = along(corners, SPOT_SPACING, QUEUE_LENGTH);
  // Angry people leave by the right of the gate, so they don't walk through the line.
  const out = map.avenueX + 1.5;
  const queue: EntranceQueue = {
    spots,
    arrival: { x: 2, y: far + 4 },
    exit: [
      { x: out, y: map.height - 0.4 },
      { x: out, y: map.height + 1 },
      { x: out + 2.5, y: map.height + 3 },
    ],
    inside: { x: map.avenueX + 0.5, y: 5.5 },
    people: [],
    arrivals: 0,
    nextArrival: 0,
  };
  queue.people = spots.map((spot) => newcomer(queue, spot));
  return queue;
}

/** Moves the queue on by `dt` seconds. */
export function updateEntranceQueue(
  map: MidwayMap,
  queue: EntranceQueue,
  dt: number,
  random: () => number,
) {
  queue.nextArrival -= dt;
  const inLine = () => queue.people.filter((p) => p.state !== 'entering' && p.state !== 'leaving');
  if (queue.nextArrival <= 0 && inLine().length < queue.spots.length) {
    // Walk up from outside to the back of the line.
    queue.people.push(newcomer(queue, queue.arrival));
    queue.nextArrival = ARRIVAL_GAP + random() * 0.6;
  }

  // Everyone in line walks up to their place, and the front one reaches the window.
  inLine().forEach((person, place) => {
    const spot = queue.spots[place];
    const target = person.path.at(-1) ?? person;
    if (target.x !== spot.x || target.y !== spot.y) person.path = [{ ...spot }];
    const arrived = followPath(person, dt, VISITOR_SPEED);
    if (!arrived || place > 0) return;

    if (person.state === 'queuing') {
      const angry = isAngryCustomer(person.customer);
      person.state = angry ? 'quoted' : 'paying';
      person.timer = angry ? QUOTE_TIME : PAY_TIME;
      // Face the window.
      person.facing = 'back';
      person.flipped = true;
      return;
    }
    person.timer -= dt;
    if (person.timer > 0) return;
    if (person.state === 'quoted') {
      // Too much. Red in the face, back out of the gate.
      person.state = 'leaving';
      person.angry = true;
      person.path = queue.exit.map((p) => ({ ...p }));
      return;
    }
    person.state = 'entering';
    person.path = findPath(map, person, queue.inside) ?? [{ ...queue.inside }];
  });

  // Paid people stroll up the avenue and into the big top; the rest storm off.
  for (const person of queue.people) {
    if (person.state === 'entering' || person.state === 'leaving')
      person.walking = !followPath(person, dt, VISITOR_SPEED);
  }
  queue.people = queue.people.filter(
    (p) => (p.state !== 'entering' && p.state !== 'leaving') || p.path.length > 0,
  );
}

/** Whether the cashier is telling someone the price. */
export function isHearingPrice(person: Queuer): boolean {
  return person.state === 'quoted';
}

/** Whether someone is storming off, red in the face, after hearing the price. */
export function isStormingOff(person: Queuer): boolean {
  return person.state === 'leaving';
}
