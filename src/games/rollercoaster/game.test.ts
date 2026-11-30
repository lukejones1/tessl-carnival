import { describe, expect, it } from 'vitest';
import {
  BONUS_PER_SECOND,
  HILLS,
  MIN_SPEED,
  PAR_TIME,
  TRACK_LENGTH,
  createState,
  distancePoints,
  fliesOff,
  setBoost,
  step,
  timeBonus,
  trackAt,
} from './game';

const FIRST_CREST = 200 + HILLS[0].length / 2;

function ride(boost: boolean) {
  const state = createState();
  setBoost(state, boost);
  while (state.phase === 'playing' && state.time < 120) step(state, 1 / 60);
  return state;
}

describe('rollercoaster', () => {
  it('starts at the station, rolling slowly, with no score', () => {
    const state = createState();
    expect(state.x).toBe(0);
    expect(state.speed).toBe(MIN_SPEED);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
  });

  it('is flat at the station and highest at a crest', () => {
    expect(trackAt(100).height).toBe(0);
    expect(trackAt(FIRST_CREST).height).toBeCloseTo(HILLS[0].height);
    expect(trackAt(TRACK_LENGTH - 1).height).toBe(0);
  });

  it('goes faster while boosting', () => {
    const coasting = createState();
    const boosting = createState();
    setBoost(boosting, true);
    step(coasting, 0.5);
    step(boosting, 0.5);
    expect(boosting.speed).toBeGreaterThan(coasting.speed);
  });

  it('never drops below the chain speed, even climbing a hill', () => {
    const state = createState();
    state.x = FIRST_CREST - 100;
    state.speed = MIN_SPEED;
    step(state, 0.1);
    expect(state.speed).toBe(MIN_SPEED);
  });

  it('flies off a crest only when going too fast for it', () => {
    expect(fliesOff(FIRST_CREST, 100)).toBe(false);
    expect(fliesOff(FIRST_CREST, 600)).toBe(true);
    expect(fliesOff(100, 2000)).toBe(false);
  });

  it('crashes when boosting the whole way, keeping the distance points', () => {
    const state = ride(true);
    expect(state.phase).toBe('crashed');
    expect(state.score).toBe(distancePoints(state.x));
  });

  it('finishes safely without boosting, too slowly for a time bonus', () => {
    const state = ride(false);
    expect(state.phase).toBe('finished');
    expect(state.time).toBeGreaterThan(PAR_TIME);
    expect(state.score).toBe(distancePoints(TRACK_LENGTH));
  });

  it('adds the time bonus when the car reaches the finish', () => {
    const state = createState();
    state.x = TRACK_LENGTH - 1;
    state.speed = 300;
    state.time = 10;
    step(state, 0.1);
    expect(state.phase).toBe('finished');
    expect(state.score).toBe(distancePoints(TRACK_LENGTH) + timeBonus(state.time));
  });

  it('scores a point per 10 px and a bonus per second under par', () => {
    expect(distancePoints(1234)).toBe(123);
    expect(distancePoints(TRACK_LENGTH + 500)).toBe(TRACK_LENGTH / 10);
    expect(timeBonus(PAR_TIME - 2)).toBe(2 * BONUS_PER_SECOND);
    expect(timeBonus(PAR_TIME + 5)).toBe(0);
  });

  it('stops moving and cannot boost once the ride is over', () => {
    const state = ride(true);
    const { x, score } = state;
    setBoost(state, true);
    step(state, 1);
    expect(state.boosting).toBe(false);
    expect(state.x).toBe(x);
    expect(state.score).toBe(score);
  });
});
