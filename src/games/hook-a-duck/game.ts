import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const CASTS = 10;
/** The stream is a loop: two straight lanes joined by half circles. */
export const STREAM = { left: 180, right: 620, centerY: 260, radius: 90 } as const;
const STRAIGHT = STREAM.right - STREAM.left;
export const LOOP_LENGTH = 2 * STRAIGHT + 2 * Math.PI * STREAM.radius;
/** The near lane, where the hook lands. */
export const HOOK_LANE_Y = STREAM.centerY + STREAM.radius;
export const ROD_Y = 60;
/** How close the hook has to land to a duck to catch it. */
export const CATCH_RADIUS = 24;
/** Seconds for the hook to go down, and again to come back up. */
export const DROP_TIME = 0.4;
const DUCK_SPEED = 90;
const DUCK_RADIUS = 18;
/** The numbers on the ducks' bases, one duck each. */
export const DUCK_VALUES = [5, 1, 10, 2, 3, 1, 20, 2] as const;

export interface Duck {
  /** Distance travelled round the loop, in pixels. */
  pos: number;
  value: number;
  caught: boolean;
}

export interface Hook {
  x: number;
  /** 0 is up by the rod, 1 is down in the stream. */
  depth: number;
  motion: 'up' | 'lowering' | 'raising';
  /** The duck on the hook, if any. */
  duck: Duck | null;
}

export interface HookADuckState {
  ducks: Duck[];
  hook: Hook;
  casts: number;
  score: number;
  /** What the last cast scored, shown while the hook comes up. */
  lastCatch: number | null;
  phase: 'playing' | 'over';
}

export function createState(): HookADuckState {
  const spacing = LOOP_LENGTH / DUCK_VALUES.length;
  const ducks = DUCK_VALUES.map((value, i) => ({ pos: spacing * i, value, caught: false }));
  return {
    ducks,
    hook: { x: WIDTH / 2, depth: 0, motion: 'up', duck: null },
    casts: CASTS,
    score: 0,
    lastCatch: null,
    phase: 'playing',
  };
}

/** Where a duck `pos` pixels round the loop is. The ducks go clockwise. */
export function pointOnStream(pos: number): { x: number; y: number } {
  const { left, right, centerY, radius } = STREAM;
  const bend = Math.PI * radius;
  const p = ((pos % LOOP_LENGTH) + LOOP_LENGTH) % LOOP_LENGTH;
  if (p < STRAIGHT) return { x: left + p, y: centerY - radius };
  if (p < STRAIGHT + bend) {
    const a = (p - STRAIGHT) / radius;
    return { x: right + radius * Math.sin(a), y: centerY - radius * Math.cos(a) };
  }
  if (p < 2 * STRAIGHT + bend) return { x: right - (p - STRAIGHT - bend), y: centerY + radius };
  const a = (p - 2 * STRAIGHT - bend) / radius;
  return { x: left - radius * Math.sin(a), y: centerY + radius * Math.cos(a) };
}

/** The hook only reaches the near lane's straight. */
export function clampHookX(x: number): number {
  return Math.min(Math.max(x, STREAM.left), STREAM.right);
}

/** The free duck nearest the hook's landing point, if it is close enough to catch. */
export function duckUnderHook(state: HookADuckState, x: number): Duck | null {
  let best: Duck | null = null;
  let bestDistance = CATCH_RADIUS;
  for (const duck of state.ducks) {
    if (duck.caught) continue;
    const point = pointOnStream(duck.pos);
    const distance = Math.hypot(point.x - x, point.y - HOOK_LANE_Y);
    if (distance <= bestDistance) {
      best = duck;
      bestDistance = distance;
    }
  }
  return best;
}

/** Lowers the hook at `x`, using one cast. Returns false if the hook can't go down. */
export function cast(state: HookADuckState, x: number): boolean {
  if (state.phase !== 'playing' || state.casts === 0 || state.hook.motion !== 'up') return false;
  state.hook.x = clampHookX(x);
  state.hook.motion = 'lowering';
  state.casts -= 1;
  state.lastCatch = null;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: HookADuckState, dt: number): void {
  for (const duck of state.ducks) {
    if (!duck.caught) duck.pos = (duck.pos + DUCK_SPEED * dt) % LOOP_LENGTH;
  }

  const { hook } = state;
  if (hook.motion === 'lowering') {
    hook.depth = Math.min(hook.depth + dt / DROP_TIME, 1);
    if (hook.depth === 1) {
      const duck = duckUnderHook(state, hook.x);
      if (duck) {
        duck.caught = true;
        hook.duck = duck;
        state.score += duck.value;
      }
      state.lastCatch = duck ? duck.value : 0;
      hook.motion = 'raising';
    }
  } else if (hook.motion === 'raising') {
    hook.depth = Math.max(hook.depth - dt / DROP_TIME, 0);
    if (hook.depth === 0) {
      // Put the duck back in the stream where it was hooked.
      if (hook.duck) hook.duck.caught = false;
      hook.duck = null;
      hook.motion = 'up';
    }
  }

  if (state.casts === 0 && hook.motion === 'up') state.phase = 'over';
}

function drawDuck(ctx: CanvasRenderingContext2D, x: number, y: number, facing: 1 | -1) {
  const { colors } = theme;
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.ellipse(x, y, DUCK_RADIUS, DUCK_RADIUS * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + facing * 10, y - 14, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.stripeA;
  ctx.beginPath();
  ctx.moveTo(x + facing * 18, y - 16);
  ctx.lineTo(x + facing * 27, y - 12);
  ctx.lineTo(x + facing * 18, y - 9);
  ctx.fill();
  ctx.fillStyle = colors.background;
  ctx.beginPath();
  ctx.arc(x + facing * 13, y - 17, 2, 0, Math.PI * 2);
  ctx.fill();
}

function draw(ctx: CanvasRenderingContext2D, state: HookADuckState, aimX: number) {
  const { colors } = theme;
  const { left, right, centerY, radius } = STREAM;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // The stream, with the island in the middle.
  const loop = () => {
    ctx.beginPath();
    ctx.arc(left, centerY, radius, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.arc(right, centerY, radius, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
  };
  ctx.strokeStyle = colors.wood;
  ctx.lineWidth = 64;
  loop();
  ctx.stroke();
  ctx.strokeStyle = colors.water;
  ctx.lineWidth = 52;
  loop();
  ctx.stroke();
  ctx.fillStyle = colors.surface;
  loop();
  ctx.fill();

  for (const duck of state.ducks) {
    if (duck.caught) continue;
    const point = pointOnStream(duck.pos);
    const ahead = pointOnStream(duck.pos + 1);
    drawDuck(ctx, point.x, point.y, ahead.x >= point.x ? 1 : -1);
  }

  // Rod along the top, line down to the hook.
  const { hook } = state;
  const hookX = hook.motion === 'up' ? clampHookX(aimX) : hook.x;
  const hookY = ROD_Y + hook.depth * (HOOK_LANE_Y - ROD_Y);
  ctx.strokeStyle = colors.wood;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(20, ROD_Y + 30);
  ctx.lineTo(hookX, ROD_Y);
  ctx.stroke();
  ctx.strokeStyle = colors.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hookX, ROD_Y);
  ctx.lineTo(hookX, hookY);
  ctx.stroke();
  ctx.strokeStyle = colors.text;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(hookX - 6, hookY, 6, 0, Math.PI);
  ctx.stroke();

  if (hook.duck) {
    const duckY = hookY + DUCK_RADIUS;
    drawDuck(ctx, hookX, duckY, 1);
    // The number on its base.
    ctx.fillStyle = colors.background;
    ctx.font = canvasFont('small', 'bold');
    ctx.textAlign = 'center';
    ctx.fillText(String(hook.duck.value), hookX, duckY + 6);
  }

  if (state.lastCatch !== null) {
    ctx.font = canvasFont('title', 'bold');
    ctx.textAlign = 'center';
    ctx.fillStyle = state.lastCatch > 0 ? colors.accent : colors.muted;
    ctx.fillText(state.lastCatch > 0 ? `+${state.lastCatch}` : 'Missed!', WIDTH / 2, centerY + 10);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Casts ${state.casts}/${CASTS}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of casts! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const hookADuck: CarnivalGame = {
  id: 'hook-a-duck',
  name: 'Hook a Duck',
  description: 'Hook the rubber ducks as they float by. The number under each duck is its score.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    let aimX = WIDTH / 2;

    const toCanvasX = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return ((event.clientX - rect.left) / rect.width) * WIDTH;
    };
    const onMove = (event: PointerEvent) => {
      aimX = toCanvasX(event);
    };
    const onDown = (event: PointerEvent) => {
      aimX = toCanvasX(event);
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        cast(state, aimX);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(hookADuck.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aimX);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default hookADuck;
