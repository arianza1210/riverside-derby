// One place for every number the match runs on: the stage and the pitch geometry, the goal frame,
// the markings, the palette, the timings of a match and the physics the engine shares with the
// drawing code. Everything is in stage pixels of a fixed 1280x720 logical area; the renderer scales
// the whole stage to the window, so no rule below depends on the size of the screen.

export const STAGE = { width: 1280, height: 720 };

/** The playing area: its left and right edges are the goal lines, its top and bottom the touchlines. */
export const PITCH = { x: 104, y: 98, w: 1072, h: 588 };

/** The centre spot, and the middle of the halfway line. */
export const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

/** The goal frame: how far the net stands behind the goal line, how wide the mouth is, the post size. */
export const GOAL = { depth: 60, mouth: 122, post: 7, mesh: 10 };

/** The markings, measured from a goal line inwards and scaled from a real 105 x 68 m pitch. */
export const MARK = {
  penaltyDepth: 168,
  penaltyWidth: 347,
  sixDepth: 56,
  sixWidth: 158,
  spot: 112,
  circle: 80,
  corner: 16,
};

export const PALETTE = {
  night: '#08130f',
  stand: '#0c1e18',
  standSeat: '#17322b',
  standSeatWarm: '#3a2a24',
  grassA: '#2d7c4d',
  grassB: '#277043',
  grassVerge: '#1d5534',
  grassGlow: 'rgba(255,255,255,0.05)',
  chalk: 'rgba(255,255,255,0.84)',
  chalkSoft: 'rgba(255,255,255,0.36)',
  net: 'rgba(240,250,255,0.72)',
  netBack: 'rgba(5,20,15,0.40)',
  post: '#f2f8ff',
  board: '#0d2820',
  boardTrim: '#1d4b3c',
  plate: 'rgba(6,17,13,0.90)',
  plateLine: 'rgba(255,255,255,0.14)',
  ink: '#f3f8f5',
  inkDim: 'rgba(223,238,229,0.60)',
  amber: '#ffcb45',
  marker: '#ffd75e',
  shadow: 'rgba(0,0,0,0.32)',
};

export const FONT = '"Segoe UI", "Helvetica Neue", Arial, "Liberation Sans", sans-serif';

/** How fast the match clock runs, and how long each pause of a match lasts, in real seconds. */
export const TIMING = {
  clock: 20,
  half: 45 * 60,
  full: 90 * 60,
  kickoff: 1.1,
  celebration: 2.6,
  halftime: 2.0,
  added: [1, 2],
};

/** Running, shaped, sprinting and tackling, in stage pixels and seconds. */
export const PLAY = {
  radius: 14,
  speed: 176,
  sprint: 1.44,
  accel: 9.5,
  staminaDrain: 0.26,
  staminaReturn: 0.20,
  controlRange: 30,
  tackleRange: 23,
  shape: 0.34,
};

/** The ball: how it rolls, how it flies and how much of its path the trail keeps. */
export const BALL = {
  radius: 9,
  rollDrag: 1.15,
  airDrag: 0.14,
  gravity: 900,
  bounce: 0.46,
  passSpeed: 470,
  shotSpeed: 830,
  maxTrail: 16,
};

/** A tiny seeded generator (mulberry32): the same seed gives the same match and the same screenshots. */
export function seededRandom(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(from, to, amount) {
  return from + (to - from) * amount;
}

/** The distance between two things that each carry x and y. */
export function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/** The unit vector from a to b, or a fallback pointing along +x when the two are on top of each other. */
export function direction(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) return { x: 1, y: 0 };
  return { x: dx / len, y: dy / len };
}
