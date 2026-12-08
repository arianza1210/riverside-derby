// The two squads, their 4-4-2 shape, their shirt numbers and how a player is drawn. NORTHPORT
// wear crimson and RIVERSIDE royal blue, each keeper in a third colour of his own; every player is
// a small circle with a shirt, shorts, a number, a facing dot and a shadow, and the player the
// keyboard is driving carries a bright marker.
import { PITCH, PLAY, PALETTE, FONT } from './config.js';

export const SQUADS = [
  {
    id: 'home',
    name: 'NORTHPORT',
    short: 'NPT',
    shirt: '#d0203c',
    shirtRim: '#6f0f1f',
    shorts: '#7d1124',
    number: '#fff6f3',
    keeper: '#f7c93f',
    keeperRim: '#8f6b12',
    keeperNumber: '#241c04',
    accent: '#ff6b7f',
  },
  {
    id: 'away',
    name: 'RIVERSIDE',
    short: 'RIV',
    shirt: '#2a56d6',
    shirtRim: '#13276b',
    shorts: '#152a6e',
    number: '#f4f7ff',
    keeper: '#3fe3a4',
    keeperRim: '#146c4c',
    keeperNumber: '#06251a',
    accent: '#7fa1ff',
  },
];

/**
 * 4-4-2 as an attacking-side shape: each slot is how far up the pitch the player lives (0 is his own
 * goal line, 1 the opponent's) and how far across it, so the same table lays out either end.
 */
export const FORMATION_442 = [
  { role: 'GK', up: 0.045, across: 0.5, number: 1, name: 'Okafor', keeper: true },
  { role: 'DF', up: 0.215, across: 0.16, number: 2, name: 'Bright', keeper: false },
  { role: 'DF', up: 0.195, across: 0.38, number: 5, name: 'Halloway', keeper: false },
  { role: 'DF', up: 0.195, across: 0.62, number: 6, name: 'Mensah', keeper: false },
  { role: 'DF', up: 0.215, across: 0.84, number: 3, name: 'Duarte', keeper: false },
  { role: 'MF', up: 0.385, across: 0.15, number: 7, name: 'Pike', keeper: false },
  { role: 'MF', up: 0.355, across: 0.37, number: 4, name: 'Sorren', keeper: false },
  { role: 'MF', up: 0.355, across: 0.63, number: 8, name: 'Adeyemi', keeper: false },
  { role: 'MF', up: 0.385, across: 0.85, number: 11, name: 'Kerr', keeper: false },
  { role: 'FW', up: 0.465, across: 0.40, number: 9, name: 'Vega', keeper: false },
  { role: 'FW', up: 0.465, across: 0.62, number: 10, name: 'Lindqvist', keeper: false },
];

/** The surnames differ by club so the scoreboard and the man-of-the-match line read like a match. */
const AWAY_NAMES = ['Marchetti', 'Osei', 'Whitlock', 'Brandt', 'Ferreira', 'Yoon', 'Castell', 'Novak', 'Ibrahim', 'Ruskin', 'Delacroix'];
const AWAY_NUMBERS = [1, 2, 5, 6, 3, 7, 4, 8, 11, 9, 10];

/**
 * A squad in its kickoff shape, attacking towards `direction` (+1 to the right, -1 to the left).
 * `baseX`/`baseY` are the shape the team returns to when the ball is elsewhere; `x`/`y` is where the
 * player is now, which the match moves.
 */
export function createTeam(teamId, direction) {
  const squad = SQUADS.find((entry) => entry.id === teamId);
  const players = FORMATION_442.map((slot, index) => {
    const away = teamId === 'away';
    const up = slot.up;
    const baseX = direction > 0 ? PITCH.x + up * PITCH.w : PITCH.x + (1 - up) * PITCH.w;
    const baseY = PITCH.y + slot.across * PITCH.h;
    return {
      id: `${teamId}-${slot.number}`,
      team: teamId,
      index,
      number: away ? AWAY_NUMBERS[index] : slot.number,
      name: away ? AWAY_NAMES[index] : slot.name,
      role: slot.role,
      isKeeper: slot.keeper,
      baseX,
      baseY,
      x: baseX,
      y: baseY,
      vx: 0,
      vy: 0,
      facing: { x: direction, y: 0 },
      stamina: 1,
      takeCooldown: 0,
      decisionT: 0,
      down: false,
      angle: 0,
      celebrate: 0,
      run: null,
      tx: baseX,
      ty: baseY,
    };
  });
  return { ...squad, direction, players };
}

/** The player of a team closest to a point; used for control, pressing and passing. */
export function nearestOf(team, point, skip) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of team.players) {
    if (player === skip) continue;
    const d = Math.hypot(player.x - point.x, player.y - point.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

/** The shirt and trim a player wears: the keeper's own colours, or the club's. */
export function kitOf(team, player) {
  return player.isKeeper
    ? { shirt: team.keeper, rim: team.keeperRim, shorts: team.keeperRim, number: team.keeperNumber }
    : { shirt: team.shirt, rim: team.shirtRim, shorts: team.shorts, number: team.number };
}

const TAU = Math.PI * 2;

/** The faint arrow that shows a teammate's run into space, drawn under the players. */
export function drawRun(ctx, player, team) {
  if (!player.run) return;
  const dx = player.run.x - player.x;
  const dy = player.run.y - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 24) return;
  const ux = dx / len;
  const uy = dy / len;
  const end = Math.min(len, 96);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.30)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(player.x + ux * 18, player.y + uy * 18);
  ctx.lineTo(player.x + ux * end, player.y + uy * end);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.moveTo(player.x + ux * (end + 9), player.y + uy * (end + 9));
  ctx.lineTo(player.x + ux * (end - 4) - uy * 6, player.y + uy * (end - 4) + ux * 6);
  ctx.lineTo(player.x + ux * (end - 4) + uy * 6, player.y + uy * (end - 4) - ux * 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * One player, top down: the shadow first, then the body with its shorts band and number, then the
 * facing dot and, if the keyboard drives him, the marker ring. A keeper who has been beaten lies on
 * the turf as a flattened shirt.
 */
export function drawPlayer(ctx, player, team, time, controlled) {
  const kit = kitOf(team, player);
  const r = PLAY.radius;
  const bob = player.celebrate > 0 ? Math.sin(time * 7 + player.index) * 2 : 0;
  const x = player.x;
  const y = player.y + bob;

  ctx.save();
  // The shadow sits on the turf and never bobs with the body.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + 8, r * 0.95, r * 0.55, 0, 0, TAU);
  ctx.fill();

  if (player.down) {
    ctx.translate(x, y + 2);
    ctx.rotate(player.angle);
    // An arm flung out the way the dive went, with a glove on the end: the keeper is reaching, and
    // the look of it says whether he got there.
    ctx.strokeStyle = kit.shirt;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, 0);
    ctx.lineTo(-r * 1.95, -r * 0.32);
    ctx.stroke();
    ctx.fillStyle = '#f4f8fb';
    ctx.beginPath();
    ctx.arc(-r * 2.1, -r * 0.4, 4.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = kit.shirt;
    ctx.strokeStyle = kit.rim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.5, r * 0.66, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = kit.number;
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), 0, 1);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = PALETTE.amber;
    for (let i = 0; i < 3; i += 1) {
      const angle = time * 4 + (i * TAU) / 3;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * 16, y - 18 + Math.sin(angle) * 5, 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Celebrating arms go up behind the head: two sleeves and the hands above them.
  if (player.celebrate > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = kit.shirt;
    ctx.lineWidth = 5;
    ctx.fillStyle = '#f7e3cf';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.55, y - r * 0.1);
      ctx.lineTo(x + side * r * 1.2, y - r * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + side * r * 1.26, y - r * 1.6, 3.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = kit.shirt;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = kit.shorts;
  ctx.fillRect(x - r, y + r * 0.52, r * 2, r);
  ctx.restore();
  ctx.strokeStyle = kit.rim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();

  // The number sits a touch above the middle, clear of the shorts band.
  ctx.fillStyle = kit.number;
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y - 2.5);

  // A small dark dot on the rim shows which way he is facing.
  const fx = player.facing.x;
  const fy = player.facing.y;
  const flen = Math.hypot(fx, fy) || 1;
  ctx.fillStyle = 'rgba(10,18,14,0.55)';
  ctx.beginPath();
  ctx.arc(x + (fx / flen) * (r - 3), y + (fy / flen) * (r - 3), 3, 0, TAU);
  ctx.fill();

  if (player.stamina < 0.995) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r + 4, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
    ctx.strokeStyle = player.stamina < 0.3 ? '#ff7a5c' : PALETTE.amber;
    ctx.beginPath();
    ctx.arc(x, y, r + 4, Math.PI * 0.18, Math.PI * (0.18 + 0.64 * player.stamina));
    ctx.stroke();
  }

  if (controlled) {
    ctx.strokeStyle = PALETTE.marker;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 7, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = PALETTE.marker;
    ctx.beginPath();
    ctx.moveTo(x - 7, y - r - 15);
    ctx.lineTo(x + 7, y - r - 15);
    ctx.lineTo(x, y - r - 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
