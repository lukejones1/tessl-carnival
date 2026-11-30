/**
 * The jungle round the midway: where its trees stand, the monkeys swinging
 * from tree to tree, and the Amazon animals wandering outside the hedge.
 * Plain functions with no canvas or DOM, so Vitest can run them.
 *
 * Tree and animal positions are in tiles; monkey positions are in world
 * pixels, the same space `toScreen` returns.
 */

import { seededRandom, toScreen, type MidwayMap, type Point } from './world';

/** Which side of the midway a row of trees or an animal's trail runs along. */
export type Side = 'back' | 'left';

export interface JungleTree extends Point {
  /** A palm, or a broad rainforest tree with vines. */
  palm: boolean;
}

/** The trees along one side, nearest row first, in order along the side. */
export interface TreeRow {
  side: Side;
  trees: JungleTree[];
}

/** How far above a tree's foot, in world pixels, a monkey's vine hangs from. */
export const CANOPY_HEIGHT = 30;
/** How far below the canopy a monkey hangs at the ends of a swing. */
export const VINE_LENGTH = 8;
/** How much further down a monkey dips in the middle of a swing. */
export const SWING_DIP = 10;

/**
 * The trees just outside the hedge along the back and left of the midway, two
 * tiles apart. They stand at least 1.4 tiles out, so the animals' trails run
 * in front of them.
 */
export function treeRows(map: MidwayMap): TreeRow[] {
  const random = seededRandom(map.width * 31 + map.height);
  const back: JungleTree[] = [];
  for (let i = 0; i < map.width; i += 2) {
    back.push({ x: i + 0.5 + random() * 0.6, y: -1.4 - random(), palm: random() < 0.35 });
  }
  const left: JungleTree[] = [];
  for (let i = 2; i < map.height; i += 2) {
    left.push({ x: -1.4 - random(), y: i + 0.5 + random() * 0.6, palm: random() < 0.35 });
  }
  return [
    { side: 'back', trees: back },
    { side: 'left', trees: left },
  ];
}

/** Trees further out, behind the near rows, so the jungle looks deep. */
export function farTrees(map: MidwayMap): JungleTree[] {
  const random = seededRandom(map.width * 17 + map.height * 3);
  const trees: JungleTree[] = [];
  for (let i = -3; i < map.width - 2; i += 2) {
    trees.push({ x: i + 1.5 + random() * 0.8, y: -3.2 - random() * 0.6, palm: random() < 0.3 });
  }
  for (let i = 1; i < map.height - 2; i += 2) {
    trees.push({ x: -3.2 - random() * 0.6, y: i + 1.5 + random() * 0.8, palm: random() < 0.3 });
  }
  // Back to front, so nearer trees paint over further ones.
  return trees.sort((a, b) => a.x + a.y - (b.x + b.y));
}

/** Where a monkey's vine is tied to the tree, in world pixels. */
export function canopyPoint(tree: Point): Point {
  const p = toScreen(tree.x, tree.y);
  return { x: p.x, y: p.y - CANOPY_HEIGHT };
}

export interface Monkey {
  /** Which row of trees it swings along, as an index into `treeRows`. */
  row: number;
  /** Where along the row it starts, in swings. */
  start: number;
  /** Swings per second. */
  speed: number;
}

export interface MonkeyPose {
  /** Where the monkey's hands hold the vine, in world pixels. */
  x: number;
  y: number;
  /** Where the vine it's holding is tied. */
  anchor: Point;
  /** 1 when heading right on screen, -1 when heading left. */
  facing: 1 | -1;
}

/** A few monkeys, spread along the rows of trees. */
export function createMonkeys(rows: readonly TreeRow[], random: () => number): Monkey[] {
  const monkeys: Monkey[] = [];
  rows.forEach((row, index) => {
    const count = row.trees.length < 3 ? 0 : Math.max(1, Math.floor(row.trees.length / 5));
    for (let i = 0; i < count; i++) {
      monkeys.push({
        row: index,
        start: random() * row.trees.length * 2,
        speed: 0.4 + random() * 0.3,
      });
    }
  });
  return monkeys;
}

/**
 * Where a monkey is at time `t`. It swings from one tree to the next, holding
 * the vine of whichever of the two trees is nearer, and turns back at the end
 * of the row.
 */
export function monkeyPose(trees: readonly Point[], monkey: Monkey, t: number): MonkeyPose {
  const spans = trees.length - 1;
  const travelled = (((monkey.start + t * monkey.speed) % (spans * 2)) + spans * 2) % (spans * 2);
  const forward = travelled < spans;
  const along = forward ? travelled : spans * 2 - travelled;
  const from = Math.min(Math.floor(along), spans - 1);
  const u = along - from;
  const a = canopyPoint(trees[from]);
  const b = canopyPoint(trees[from + 1]);
  const goesRight = b.x >= a.x === forward;
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u + VINE_LENGTH + SWING_DIP * Math.sin(Math.PI * u),
    anchor: u < 0.5 ? a : b,
    facing: goesRight ? 1 : -1,
  };
}

export const ANIMAL_KINDS = ['jaguar', 'capybara', 'tapir', 'anteater'] as const;
export type AnimalKind = (typeof ANIMAL_KINDS)[number];

/** How far out from the hedge, in tiles, the animals' trails run. */
export const TRAIL_OFFSET = 1;
/** Tiles per second. */
export const ANIMAL_SPEED = 0.7;

export interface Animal {
  kind: AnimalKind;
  side: Side;
  /** How far along its side it is, in tiles. */
  along: number;
  /** How much further out than the trail it walks, in tiles. */
  lane: number;
  /** 1 walking away from the corner, -1 back towards it. */
  dir: 1 | -1;
  speed: number;
  /** Seconds left standing still. */
  rest: number;
  /** How far its legs have walked, for drawing them. */
  stride: number;
}

/** How long a side's trail is, in tiles. */
export function trailLength(map: MidwayMap, side: Side): number {
  return side === 'back' ? map.width : map.height;
}

/** One of each kind of animal, and a few more, shared between the sides. */
export function createAnimals(map: MidwayMap, count: number, random: () => number): Animal[] {
  return Array.from({ length: count }, (_, i) => {
    const side: Side = i % 2 === 0 ? 'back' : 'left';
    return {
      kind: ANIMAL_KINDS[i % ANIMAL_KINDS.length],
      side,
      along: random() * trailLength(map, side),
      lane: random() * 0.2,
      dir: random() < 0.5 ? 1 : -1,
      speed: ANIMAL_SPEED * (0.7 + random() * 0.6),
      rest: 0,
      stride: 0,
    };
  });
}

/**
 * Moves an animal along its trail. It turns round at either end, and now and
 * then stops for a moment, sometimes turning back when it sets off again.
 */
export function updateAnimal(map: MidwayMap, animal: Animal, dt: number, random: () => number) {
  if (animal.rest > 0) {
    animal.rest = Math.max(0, animal.rest - dt);
    if (animal.rest === 0 && random() < 0.4) animal.dir = animal.dir === 1 ? -1 : 1;
    return;
  }
  const length = trailLength(map, animal.side);
  animal.along += animal.dir * animal.speed * dt;
  animal.stride += animal.speed * dt;
  if (animal.along <= 0) {
    animal.along = 0;
    animal.dir = 1;
  } else if (animal.along >= length) {
    animal.along = length;
    animal.dir = -1;
  } else if (random() < dt * 0.15) {
    animal.rest = 1 + random() * 3;
  }
}

/** Where an animal stands, in tiles. */
export function animalPosition(animal: Animal): Point {
  const out = -TRAIL_OFFSET - animal.lane;
  return animal.side === 'back' ? { x: animal.along, y: out } : { x: out, y: animal.along };
}

/** 1 when an animal is heading right on screen, -1 when heading left. */
export function animalFacing(animal: Animal): 1 | -1 {
  // Along the back, +x runs down-right; along the left, +y runs down-left.
  return animal.side === 'back' ? animal.dir : animal.dir === 1 ? -1 : 1;
}
