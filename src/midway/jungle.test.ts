import { describe, expect, it } from 'vitest';
import {
  ANIMAL_KINDS,
  animalFacing,
  animalPosition,
  canopyPoint,
  createAnimals,
  createMonkeys,
  farTrees,
  monkeyPose,
  trailLength,
  treeRows,
  updateAnimal,
  VINE_LENGTH,
  type Animal,
  type Monkey,
} from './jungle';
import { layoutMidway, seededRandom } from './world';

const map = layoutMidway(['a', 'b', 'c']);

describe('treeRows', () => {
  it('plants trees outside the hedge, behind the animal trails', () => {
    const [back, left] = treeRows(map);
    expect(back.side).toBe('back');
    expect(left.side).toBe('left');
    for (const tree of back.trees) expect(tree.y).toBeLessThanOrEqual(-1.4);
    for (const tree of left.trees) expect(tree.x).toBeLessThanOrEqual(-1.4);
    for (const tree of farTrees(map)) expect(Math.min(tree.x, tree.y)).toBeLessThan(-3);
  });

  it('stands in the same place every time', () => {
    expect(treeRows(map)).toEqual(treeRows(map));
    expect(farTrees(map)).toEqual(farTrees(map));
  });

  it('mixes palms in with the rainforest trees', () => {
    const trees = [...treeRows(map).flatMap((row) => row.trees), ...farTrees(map)];
    expect(trees.some((t) => t.palm)).toBe(true);
    expect(trees.some((t) => !t.palm)).toBe(true);
  });
});

describe('monkeyPose', () => {
  const trees = treeRows(map)[0].trees;
  const monkey: Monkey = { row: 0, start: 0, speed: 1 };

  it('hangs below a tree at the end of each swing', () => {
    const pose = monkeyPose(trees, monkey, 1);
    const canopy = canopyPoint(trees[1]);
    expect(pose.x).toBeCloseTo(canopy.x);
    expect(pose.y).toBeCloseTo(canopy.y + VINE_LENGTH);
  });

  it('dips lower halfway between two trees', () => {
    const middle = monkeyPose(trees, monkey, 0.5);
    const a = canopyPoint(trees[0]);
    const b = canopyPoint(trees[1]);
    expect(middle.y).toBeGreaterThan((a.y + b.y) / 2 + VINE_LENGTH);
  });

  it('holds the vine of the nearer tree', () => {
    expect(monkeyPose(trees, monkey, 0.2).anchor).toEqual(canopyPoint(trees[0]));
    expect(monkeyPose(trees, monkey, 0.8).anchor).toEqual(canopyPoint(trees[1]));
  });

  it('turns back at the end of the row', () => {
    const spans = trees.length - 1;
    const out = monkeyPose(trees, monkey, spans - 0.5);
    const back = monkeyPose(trees, monkey, spans + 0.5);
    expect(out.x).toBeCloseTo(back.x);
    expect(out.facing).toBe(1);
    expect(back.facing).toBe(-1);
  });

  it('puts monkeys on every row with enough trees', () => {
    const monkeys = createMonkeys(treeRows(map), seededRandom(1));
    expect(new Set(monkeys.map((m) => m.row))).toEqual(new Set([0, 1]));
  });
});

describe('animals', () => {
  const animal = (over: Partial<Animal> = {}): Animal => ({
    kind: 'capybara',
    side: 'back',
    along: 5,
    lane: 0,
    dir: 1,
    speed: 1,
    rest: 0,
    stride: 0,
    ...over,
  });
  const never = () => 0.99;

  it('brings every kind of animal', () => {
    const animals = createAnimals(map, 6, seededRandom(2));
    expect(new Set(animals.map((a) => a.kind))).toEqual(new Set(ANIMAL_KINDS));
    expect(new Set(animals.map((a) => a.side))).toEqual(new Set(['back', 'left']));
  });

  it('walks outside the hedge, in front of the trees', () => {
    for (const a of createAnimals(map, 8, seededRandom(3))) {
      const p = animalPosition(a);
      const out = a.side === 'back' ? p.y : p.x;
      expect(out).toBeLessThanOrEqual(-1);
      expect(out).toBeGreaterThan(-1.4);
    }
  });

  it('walks along its trail', () => {
    const a = animal();
    updateAnimal(map, a, 0.5, never);
    expect(a.along).toBeCloseTo(5.5);
    expect(a.stride).toBeGreaterThan(0);
  });

  it('turns round at the end of its trail', () => {
    const a = animal({ side: 'left', along: trailLength(map, 'left') - 0.1 });
    updateAnimal(map, a, 0.5, never);
    expect(a.along).toBe(trailLength(map, 'left'));
    expect(a.dir).toBe(-1);
    const b = animal({ along: 0.1, dir: -1 });
    updateAnimal(map, b, 0.5, never);
    expect(b.dir).toBe(1);
  });

  it('stays put while it rests', () => {
    const a = animal({ rest: 2 });
    updateAnimal(map, a, 0.5, never);
    expect(a.along).toBe(5);
    expect(a.rest).toBeCloseTo(1.5);
  });

  it('faces the way it walks on screen', () => {
    expect(animalFacing(animal({ side: 'back', dir: 1 }))).toBe(1);
    expect(animalFacing(animal({ side: 'left', dir: 1 }))).toBe(-1);
  });
});
