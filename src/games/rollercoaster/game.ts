import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

/** Gravity, in px/s². */
export const GRAVITY = 600;
/** Extra push while the rider holds the boost, in px/s². */
export const BOOST = 320;
/** Fraction of the speed lost to friction each second. */
export const DRAG = 0.05;
/** The chain under the track never lets the car go slower than this, in px/s. */
export const MIN_SPEED = 40;
/** Finishing faster than this many seconds earns a time bonus. */
export const PAR_TIME = 30;
/** Bonus points for every second under par. */
export const BONUS_PER_SECOND = 20;

const STATION_LENGTH = 200;
const FINISH_LENGTH = 300;
/** Each hill is one smooth bump: how long it is and how high its crest is, in px. */
export const HILLS = [
  { length: 700, height: 140 },
  { length: 900, height: 220 },
  { length: 800, height: 100 },
  { length: 1000, height: 260 },
  { length: 950, height: 160 },
] as const;
export const TRACK_LENGTH =
  STATION_LENGTH + HILLS.reduce((sum, hill) => sum + hill.length, 0) + FINISH_LENGTH;

const GROUND = HEIGHT - 80;
/** Where the car sits on the screen; the track scrolls past it. */
const CAR_SCREEN_X = 220;

export interface RollercoasterState {
  /** How far along the track the car is, in px. */
  x: number;
  /** Speed along the track, in px/s. */
  speed: number;
  boosting: boolean;
  time: number;
  score: number;
  phase: 'playing' | 'crashed' | 'finished';
}

export function createState(): RollercoasterState {
  return { x: 0, speed: MIN_SPEED, boosting: false, time: 0, score: 0, phase: 'playing' };
}

/** The track's height above the ground at `x`, with its first and second derivatives. */
export function trackAt(x: number): { height: number; slope: number; bend: number } {
  let start = STATION_LENGTH;
  for (const hill of HILLS) {
    if (x >= start && x < start + hill.length) {
      const k = (2 * Math.PI) / hill.length;
      const t = k * (x - start);
      const half = hill.height / 2;
      return {
        height: half * (1 - Math.cos(t)),
        slope: half * k * Math.sin(t),
        bend: half * k * k * Math.cos(t),
      };
    }
    start += hill.length;
  }
  return { height: 0, slope: 0, bend: 0 };
}

/**
 * True when the car is going too fast for the track's curve at `x` and would
 * lift off it: over a crest, the pull needed to follow the track is more
 * than gravity gives.
 */
export function fliesOff(x: number, speed: number): boolean {
  const { slope, bend } = trackAt(x);
  const stretch = Math.sqrt(1 + slope * slope);
  const curvature = -bend / stretch ** 3;
  return speed * speed * curvature > GRAVITY / stretch;
}

/** One point per 10 px of track covered. */
export function distancePoints(x: number): number {
  return Math.floor(Math.min(x, TRACK_LENGTH) / 10);
}

/** Points for finishing under par: BONUS_PER_SECOND for each second saved, rounded down. */
export function timeBonus(time: number): number {
  return Math.max(0, Math.floor((PAR_TIME - time) * BONUS_PER_SECOND));
}

export function setBoost(state: RollercoasterState, boosting: boolean): void {
  state.boosting = boosting && state.phase === 'playing';
}

/** Advances the ride by `dt` seconds. */
export function step(state: RollercoasterState, dt: number): void {
  if (state.phase !== 'playing') return;

  const { slope } = trackAt(state.x);
  const stretch = Math.sqrt(1 + slope * slope);
  const downhill = (-GRAVITY * slope) / stretch;
  const push = state.boosting ? BOOST : 0;
  state.speed += (downhill + push - DRAG * state.speed) * dt;
  state.speed = Math.max(state.speed, MIN_SPEED);
  state.x += (state.speed / stretch) * dt;
  state.time += dt;
  state.score = distancePoints(state.x);

  if (state.x >= TRACK_LENGTH) {
    state.x = TRACK_LENGTH;
    state.score += timeBonus(state.time);
    state.phase = 'finished';
    state.boosting = false;
  } else if (fliesOff(state.x, state.speed)) {
    state.phase = 'crashed';
    state.boosting = false;
  }
}

function draw(ctx: CanvasRenderingContext2D, state: RollercoasterState) {
  const { colors } = theme;
  const offset = state.x - CAR_SCREEN_X;
  const screenY = (x: number) => GROUND - trackAt(x).height;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Supports under the track, every 40 px of track.
  ctx.strokeStyle = colors.wood;
  ctx.lineWidth = 4;
  const firstPost = Math.ceil(offset / 40) * 40;
  for (let x = firstPost; x < offset + WIDTH; x += 40) {
    if (x < 0 || x > TRACK_LENGTH) continue;
    ctx.beginPath();
    ctx.moveTo(x - offset, HEIGHT);
    ctx.lineTo(x - offset, screenY(x));
    ctx.stroke();
  }

  // The rails.
  ctx.strokeStyle = colors.muted;
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let sx = 0; sx <= WIDTH; sx += 4) {
    const x = Math.min(Math.max(sx + offset, 0), TRACK_LENGTH);
    if (sx === 0) ctx.moveTo(sx, screenY(x));
    else ctx.lineTo(sx, screenY(x));
  }
  ctx.stroke();

  // Station flags at the start and the finish.
  for (const x of [0, TRACK_LENGTH]) {
    const sx = x - offset;
    ctx.fillStyle = colors.surface;
    ctx.fillRect(sx - 4, GROUND - 120, 8, 120);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
      ctx.fillRect(sx + 4, GROUND - 120 + i * 10, 40, 10);
    }
  }

  // The car, tilted to the track.
  const { slope } = trackAt(state.x);
  ctx.save();
  ctx.translate(CAR_SCREEN_X, screenY(state.x));
  ctx.rotate(-Math.atan(slope));
  ctx.fillStyle = state.phase === 'crashed' ? colors.danger : colors.accent;
  ctx.fillRect(-28, -30, 56, 24);
  ctx.fillStyle = colors.stripeA;
  ctx.fillRect(-28, -14, 56, 6);
  ctx.fillStyle = colors.surface;
  for (const wx of [-16, 16]) {
    ctx.beginPath();
    ctx.arc(wx, -4, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, 32);
  ctx.textAlign = 'right';
  ctx.fillText(`Time ${state.time.toFixed(1)}s`, WIDTH - 16, 32);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.boosting ? colors.accent : colors.muted;
  ctx.font = canvasFont('small');
  ctx.fillText('Hold the mouse or Space to boost. Ease off before the crests!', WIDTH / 2, 32);

  if (state.phase !== 'playing') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = state.phase === 'crashed' ? colors.danger : colors.accent;
    ctx.font = canvasFont('title', 'bold');
    const headline = state.phase === 'crashed' ? 'You flew off the track!' : 'You made it!';
    ctx.fillText(`${headline} You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click or press Space to ride again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const rollercoaster: CarnivalGame = {
  id: 'rollercoaster',
  name: 'Rollercoaster',
  description: 'Boost your car round the hills as fast as you dare, without flying off a crest.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const press = () => {
      if (state.phase === 'playing') {
        setBoost(state, true);
      } else {
        state = createState();
        scoreRecorded = false;
      }
    };
    const release = () => setBoost(state, false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      event.preventDefault();
      if (!event.repeat) press();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') release();
    };
    canvas.addEventListener('pointerdown', press);
    window.addEventListener('pointerup', release);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport the car.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase !== 'playing' && !scoreRecorded) {
        recordScore(rollercoaster.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', press);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  },
};

export default rollercoaster;
