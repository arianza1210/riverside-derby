// Everything drawn on top of the pitch: the scoreboard across the top with the two names, the score,
// the match clock, the half and the added time, the possession bar and the shots; the line of controls
// along the bottom; a short toast for a restart; and the full-time panel with the final score, the
// numbers, the scorers and the man of the match.
import { FONT, PALETTE, PITCH, STAGE, TIMING, clamp } from './config.js';
import { PHASE } from './rules.js';

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, weight, colour, align, spacing) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = `${spacing ?? 0}px`;
  ctx.fillText(value, x, y);
  ctx.letterSpacing = '0px';
  return ctx.measureText(value).width;
}

/** 67:12 from a count of match seconds; the caller decides what to show once a half has run out. */
export function formatClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** The clock as broadcast shows it: 34:18 in normal time, 90:00 and a +2 chip once added time runs. */
export function clockText(match) {
  const halfEnd = match.half === 1 ? TIMING.half : TIMING.full;
  if (match.phase === PHASE.FULLTIME) return '90:00';
  if (match.clock >= halfEnd) return formatClock(halfEnd);
  return formatClock(match.clock);
}

export function addedMinutes(match) {
  const halfEnd = match.half === 1 ? TIMING.half : TIMING.full;
  if (match.phase === PHASE.FULLTIME) return match.addedMinutes[1];
  if (match.clock < halfEnd) return 0;
  return match.addedMinutes[match.half - 1];
}

export function halfLabel(match) {
  if (match.phase === PHASE.FULLTIME) return 'FULL TIME';
  if (match.phase === PHASE.HALFTIME) return 'HALF TIME';
  return match.half === 1 ? '1ST HALF' : '2ND HALF';
}

/** How much of the ball each side has had, as two shares of one. */
export function possessionShare(match) {
  const home = match.poss.home;
  const away = match.poss.away;
  const total = home + away;
  if (total <= 0) return { home: 0.5, away: 0.5 };
  return { home: home / total, away: away / total };
}

function divider(ctx, x) {
  ctx.strokeStyle = PALETTE.plateLine;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, 18);
  ctx.lineTo(x, 78);
  ctx.stroke();
}

/**
 * The top bar: possession on the left, the scoreboard and clock in the middle, the shots on the right.
 * Sized so the whole of it still reads when the frame is shrunk to 768 by 480.
 */
export function drawScoreboard(ctx, match) {
  const home = match.teams.home;
  const away = match.teams.away;
  const share = possessionShare(match);

  ctx.save();
  rounded(ctx, 16, 6, STAGE.width - 32, 84, 16);
  ctx.fillStyle = PALETTE.plate;
  ctx.fill();
  ctx.strokeStyle = PALETTE.plateLine;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  divider(ctx, 392);
  divider(ctx, 888);

  // ---- possession ----
  text(ctx, 'POSSESSION', 36, 34, 20, 700, PALETTE.inkDim, 'left', 2);
  const barX = 36;
  const barW = 336;
  const barY = 44;
  rounded(ctx, barX, barY, barW, 16, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  ctx.save();
  rounded(ctx, barX, barY, barW, 16, 8);
  ctx.clip();
  const split = Math.round((barW - 4) * share.home);
  ctx.fillStyle = home.shirt;
  ctx.fillRect(barX, barY, split, 16);
  ctx.fillStyle = away.shirt;
  ctx.fillRect(barX + split + 4, barY, barW - split - 4, 16);
  ctx.restore();
  text(ctx, `${Math.round(share.home * 100)}%`, barX, 82, 20, 700, PALETTE.ink, 'left');
  text(ctx, `${Math.round(share.away * 100)}%`, barX + barW, 82, 20, 700, PALETTE.ink, 'right');

  // ---- the scoreboard ----
  const homeName = text(ctx, home.name, 590, 44, 28, 700, PALETTE.ink, 'right');
  text(ctx, '–', 640, 46, 30, 700, PALETTE.inkDim, 'center');
  const scoreWidth = text(ctx, String(match.score.home), 620, 46, 34, 800, PALETTE.ink, 'right');
  const awayScore = text(ctx, String(match.score.away), 660, 46, 34, 800, PALETTE.ink, 'left');
  const awayName = text(ctx, away.name, 690, 44, 28, 700, PALETTE.ink, 'left');

  // A bar of each club's colour under its name.
  ctx.fillStyle = home.shirt;
  ctx.fillRect(590 - homeName - 4, 52, homeName + 4, 4);
  ctx.fillStyle = away.shirt;
  ctx.fillRect(690, 52, Math.max(awayName, 8) + 4, 4);

  // The clock and the half, as one centred cluster.
  const clock = clockText(match);
  const added = addedMinutes(match);
  const clockW = 74;
  ctx.font = `700 20px ${FONT}`;
  const halfW = ctx.measureText(halfLabel(match)).width;
  const clusterW = clockW + 12 + (added > 0 ? 46 + 16 : 0) + halfW;
  let x = 640 - clusterW / 2;
  rounded(ctx, x, 60, clockW, 26, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  text(ctx, clock, x + clockW / 2, 80, 20, 700, PALETTE.ink, 'center', 0.5);
  x += clockW + 12;
  if (added > 0) {
    rounded(ctx, x, 60, 46, 26, 7);
    ctx.fillStyle = PALETTE.amber;
    ctx.fill();
    text(ctx, `+${added}`, x + 23, 80, 20, 800, '#1a1405', 'center');
    x += 46 + 16;
  }
  text(ctx, halfLabel(match), x, 80, 20, 700, PALETTE.inkDim, 'left', 1.5);

  // ---- shots ----
  text(ctx, 'SHOTS', 920, 40, 20, 700, PALETTE.inkDim, 'left', 2);
  text(ctx, `${match.shots.home} – ${match.shots.away}`, 1232, 40, 22, 700, PALETTE.ink, 'right');
  text(ctx, 'ON TARGET', 920, 70, 20, 700, PALETTE.inkDim, 'left', 2);
  text(ctx, `${match.onTarget.home} – ${match.onTarget.away}`, 1232, 70, 22, 700, PALETTE.ink, 'right');
  ctx.restore();
}

/** The thin line of controls under the pitch. */
export function drawControls(ctx) {
  ctx.save();
  rounded(ctx, 16, 690, STAGE.width - 32, 26, 9);
  ctx.fillStyle = 'rgba(6,17,13,0.78)';
  ctx.fill();
  text(
    ctx,
    'ARROWS / WASD MOVE  ·  SPACE PASS  ·  SHIFT SPRINT  ·  MOUSE AIM  ·  CLICK SHOOT  ·  ENTER RESTART',
    STAGE.width / 2,
    708,
    20,
    600,
    PALETTE.inkDim,
    'center',
    0.4,
  );
  ctx.restore();
}

/** A short note for a throw-in or a corner, fading out above the pitch. */
export function drawToast(ctx, match) {
  if (!match.flash || match.phase === PHASE.FULLTIME) return;
  const alpha = clamp(match.flash.t / 0.6, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 20px ${FONT}`;
  const width = ctx.measureText(match.flash.text).width + 34;
  const x = PITCH.x + PITCH.w / 2;
  rounded(ctx, x - width / 2, PITCH.y + 18, width, 34, 10);
  ctx.fillStyle = 'rgba(6,17,13,0.86)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.plateLine;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, match.flash.text, x, PITCH.y + 42, 20, 700, PALETTE.ink, 'center', 1);
  ctx.restore();
}

/**
 * The goal banner: while the celebration runs, the line a broadcast would put up says who scored and
 * when, across the top of the pitch, so the frame a goal makes is never mistaken for a near miss.
 */
export function drawGoalBanner(ctx, match) {
  if (match.phase !== PHASE.GOAL) return;
  const scorer = match.ball.lastTouch;
  const team = scorer ? match.teams[scorer.team] : match.teams.home;
  const minute = Math.max(1, Math.floor(match.clock / 60));
  const label = `${scorer ? scorer.name.toUpperCase() : team.name} ${minute}' · ${team.name}`;
  const grow = Math.min(1, 0.55 + match.phaseT * 2.4);
  ctx.save();
  ctx.translate(PITCH.x + PITCH.w / 2, PITCH.y + 36);
  ctx.scale(grow, grow);
  ctx.font = `800 34px ${FONT}`;
  ctx.letterSpacing = '3px';
  const goalW = ctx.measureText('GOAL').width;
  ctx.letterSpacing = '0.5px';
  ctx.font = `700 22px ${FONT}`;
  const labelW = ctx.measureText(label).width;
  ctx.letterSpacing = '0px';
  const total = Math.ceil(goalW + labelW + 76);
  rounded(ctx, -total / 2, -34, total, 68, 16);
  ctx.fillStyle = 'rgba(6,17,13,0.93)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,203,69,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = team.shirt;
  ctx.fillRect(-total / 2 + 12, -22, 6, 44);
  text(ctx, 'GOAL', -total / 2 + 28, 13, 34, 800, PALETTE.amber, 'left', 3);
  text(ctx, label, -total / 2 + 28 + goalW + 22, 11, 22, 700, PALETTE.ink, 'left', 0.5);
  ctx.restore();
}

/** "VEGA 34' · RUSKIN 62' · VEGA 88'" from the scorers, in the order they scored. */
function scorerLine(match) {
  if (match.scorers.length === 0) return 'NO GOALS';
  return match.scorers
    .slice()
    .sort((a, b) => a.minute - b.minute)
    .map((goal) => `${goal.name.toUpperCase()} ${goal.minute}'`)
    .join('   ·   ');
}

/**
 * The full-time panel over a dimmed pitch: the final score, the shots, the possession, who scored and
 * the man of the match, with the line that starts another match.
 */
export function drawFullTime(ctx, match) {
  if (match.phase !== PHASE.FULLTIME) return;
  const panel = { x: 356, y: 118, w: 568, h: 486 };
  ctx.save();

  // Dim the pitch but keep it visible behind the panel.
  ctx.fillStyle = 'rgba(4,12,9,0.58)';
  ctx.fillRect(PITCH.x - 24, PITCH.y - 24, PITCH.w + 48, PITCH.h + 48);

  rounded(ctx, panel.x, panel.y, panel.w, panel.h, 22);
  ctx.fillStyle = 'rgba(7,19,14,0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // A gold hairline under the top edge, the way a broadcast caption is trimmed.
  ctx.save();
  rounded(ctx, panel.x, panel.y, panel.w, panel.h, 22);
  ctx.clip();
  const trim = ctx.createLinearGradient(panel.x, 0, panel.x + panel.w, 0);
  trim.addColorStop(0, 'rgba(255,203,69,0.0)');
  trim.addColorStop(0.5, 'rgba(255,203,69,0.85)');
  trim.addColorStop(1, 'rgba(255,203,69,0.0)');
  ctx.fillStyle = trim;
  ctx.fillRect(panel.x, panel.y, panel.w, 3);
  ctx.restore();

  const centreX = panel.x + panel.w / 2;
  const inner = panel.x + 36;
  const innerRight = panel.x + panel.w - 36;
  const home = match.teams.home;
  const away = match.teams.away;

  text(ctx, 'FULL TIME', centreX, panel.y + 56, 34, 800, PALETTE.amber, 'center', 5);

  const homeName = text(ctx, home.name, centreX - 70, panel.y + 112, 26, 700, PALETTE.ink, 'right');
  text(ctx, '–', centreX, panel.y + 114, 28, 700, PALETTE.inkDim, 'center');
  text(ctx, String(match.score.home), centreX - 32, panel.y + 114, 34, 800, PALETTE.ink, 'right');
  text(ctx, String(match.score.away), centreX + 32, panel.y + 114, 34, 800, PALETTE.ink, 'left');
  const awayName = text(ctx, away.name, centreX + 70, panel.y + 112, 26, 700, PALETTE.ink, 'left');
  ctx.fillStyle = home.shirt;
  ctx.fillRect(centreX - 70 - homeName, panel.y + 120, homeName, 4);
  ctx.fillStyle = away.shirt;
  ctx.fillRect(centreX + 70, panel.y + 120, awayName, 4);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(inner, panel.y + 146);
  ctx.lineTo(innerRight, panel.y + 146);
  ctx.stroke();

  const share = possessionShare(match);
  const rows = [
    ['SHOTS', `${match.shots.home} – ${match.shots.away}`],
    ['ON TARGET', `${match.onTarget.home} – ${match.onTarget.away}`],
    ['POSSESSION', `${Math.round(share.home * 100)}% – ${Math.round(share.away * 100)}%`],
  ];
  let y = panel.y + 184;
  for (const [label, value] of rows) {
    text(ctx, label, inner, y, 20, 700, PALETTE.inkDim, 'left', 2);
    text(ctx, value, innerRight, y, 22, 700, PALETTE.ink, 'right');
    y += 42;
  }

  text(ctx, 'GOALS', inner, y, 20, 700, PALETTE.inkDim, 'left', 2);
  text(ctx, scorerLine(match), innerRight, y, 20, 600, PALETTE.ink, 'right');
  y += 38;

  const motm = match.motm;
  text(ctx, 'MAN OF THE MATCH', inner, y + 20, 20, 700, PALETTE.inkDim, 'left', 2);
  if (motm) {
    const club = match.teams[motm.team] ?? home;
    text(ctx, `${motm.number} · ${motm.name.toUpperCase()}  ${club.name}`, innerRight, y + 20, 22, 700, PALETTE.amber, 'right');
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(inner, panel.y + panel.h - 86);
  ctx.lineTo(innerRight, panel.y + panel.h - 86);
  ctx.stroke();

  ctx.font = `700 22px ${FONT}`;
  const prompt = 'PRESS ENTER TO PLAY AGAIN';
  const width = ctx.measureText(prompt).width + 44;
  rounded(ctx, centreX - width / 2, panel.y + panel.h - 78, width, 44, 12);
  ctx.fillStyle = PALETTE.amber;
  ctx.fill();
  text(ctx, prompt, centreX, panel.y + panel.h - 48, 22, 800, '#1a1405', 'center', 1);

  ctx.restore();
}

/** A scan line of faint stripes over the whole frame; the finish that makes the canvas look printed. */
export function drawVignette(ctx) {
  const shade = ctx.createRadialGradient(STAGE.width / 2, STAGE.height / 2, 240, STAGE.width / 2, STAGE.height / 2, 760);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
}
