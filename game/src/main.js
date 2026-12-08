// Boot, the canvas fit, the ?shot dispatch and the one loop that runs the match. The stage is a fixed
// 1280x720 logical area that is scaled to fit the window and centred, so the game looks the same on
// any screen; the match itself advances in fixed 1/60 s steps however fast the display runs.
//
// ?seed=N fixes the match's loose-ball decisions. ?shot=1-kickoff|2-attack|3-goal|4-fulltime stages
// that frame of the match instead of running the clock, and sets window.__shotReady once it is painted,
// which is how screenshots.json takes a deterministic screenshot.
import { PALETTE, STAGE } from './config.js';
import { PHASE, createMatch, stepMatch } from './rules.js';
import { drawCornerFlags, drawCrowd, drawGoals, drawPitch, drawStadium } from './pitch.js';
import { drawPlayer, drawRun } from './squads.js';
import { drawArc, drawBall, drawTrail } from './ball.js';
import { drawControls, drawFullTime, drawGoalBanner, drawScoreboard, drawToast, drawVignette } from './hud.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;
const input = createInput(canvas);

let view = { dpr: 1, scale: 1, x: 0, y: 0 };
let match = null;
let lastStatus = '';

/** The pitch, its goals and the crowd never change between frames, so they are painted once into this
 * layer and blitted; only a rippling net redraws it, for the couple of seconds a celebration lasts. */
const pitchLayer = document.createElement('canvas');
pitchLayer.width = STAGE.width;
pitchLayer.height = STAGE.height;
const pitchCtx = pitchLayer.getContext('2d');
let pitchKey = '';

function paintPitch() {
  const ripple = match.netRipple;
  const key = ripple ? `${ripple.side}:${ripple.phase.toFixed(2)}:${ripple.strength.toFixed(2)}` : 'still';
  if (key === pitchKey) return;
  pitchKey = key;
  drawStadium(pitchCtx);
  drawCrowd(pitchCtx, ripple, match.anim);
  drawPitch(pitchCtx);
  drawGoals(pitchCtx, ripple);
  drawCornerFlags(pitchCtx);
}

/** A fresh match, or the staged frame when the page was opened with ?shot=. */
function reset() {
  const next = createMatch(seed);
  if (shot) stageShot(next, shot);
  return next;
}

/** Fit the 1280x720 stage into the window, leaving a dark letterbox where the window is a different shape. */
function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const scale = Math.min(width / STAGE.width, height / STAGE.height);
  view = { dpr, scale, x: (width - STAGE.width * scale) / 2, y: (height - STAGE.height * scale) / 2 };
}

/** Client pixels to stage pixels: what the mouse is aiming at on the pitch. */
function toStage(point) {
  return { x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale };
}

/** A small aiming crosshair under the pointer while the controlled player has the ball. */
function drawAim() {
  if (!input.mouse.inside || shot) return;
  if (!match.controlled || match.ball.owner !== match.controlled) return;
  const point = toStage(input.mouse);
  if (point.x < 0 || point.y < 0 || point.x > STAGE.width || point.y > STAGE.height) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,215,94,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(point.x, point.y, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(point.x - 17, point.y);
  ctx.lineTo(point.x - 5, point.y);
  ctx.moveTo(point.x + 5, point.y);
  ctx.lineTo(point.x + 17, point.y);
  ctx.moveTo(point.x, point.y - 17);
  ctx.lineTo(point.x, point.y - 5);
  ctx.moveTo(point.x, point.y + 5);
  ctx.lineTo(point.x, point.y + 17);
  ctx.stroke();
  ctx.restore();
}

/** Everything, painted once per frame, in the order a camera would see it. */
function draw() {
  const { dpr, scale, x, y } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = PALETTE.night;
  ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.rect(0, 0, STAGE.width, STAGE.height);
  ctx.clip();

  paintPitch();
  ctx.drawImage(pitchLayer, 0, 0);

  const bodies = [];
  for (const team of Object.values(match.teams)) {
    for (const player of team.players) bodies.push({ player, team });
  }
  for (const body of bodies) drawRun(ctx, body.player, body.team);
  drawTrail(ctx, match.ball);
  drawArc(ctx, match.ball);
  bodies.sort((a, b) => a.player.y - b.player.y);
  for (const body of bodies) drawPlayer(ctx, body.player, body.team, match.anim, body.player === match.controlled);
  drawBall(ctx, match.ball);

  drawVignette(ctx);
  drawScoreboard(ctx, match);
  drawToast(ctx, match);
  drawGoalBanner(ctx, match);
  drawFullTime(ctx, match);
  drawControls(ctx);
  drawAim(ctx);
  ctx.restore();
}

/** The line a screen reader reads out, and the fallback text when a canvas does not paint. */
function announce() {
  const line = `${match.teams.home.name} ${match.score.home}, ${match.teams.away.name} ${match.score.away}, ${match.half === 1 ? 'first' : 'second'} half`;
  if (line !== lastStatus) {
    lastStatus = line;
    if (status) status.textContent = line;
  }
}

let previous = performance.now();
let accumulator = 0;
let reported = false;

function frame(now) {
  const dt = Math.min(0.25, (now - previous) / 1000);
  previous = now;

  try {
    if (!shot) {
      const state = input.read();
      const command = {
        dx: state.dx,
        dy: state.dy,
        sprint: state.sprint,
        pass: state.pass,
        shootAt: state.shootClient ? toStage(state.shootClient) : null,
      };
      accumulator += dt;
      let first = true;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const stepInput = first ? command : { ...command, pass: false, shootAt: null };
        stepMatch(match, stepInput, STEP);
        first = false;
      }
      if (state.confirm && match.phase === PHASE.FULLTIME) {
        match = reset();
        accumulator = 0;
      }
      announce();
    }
    draw();
  } catch (err) {
    // One bad frame must not stop the match: say so once and keep the loop alive.
    if (!reported) {
      reported = true;
      console.error('frame failed:', err);
    }
  }

  if (shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  fit();
});

document.addEventListener('visibilitychange', () => {
  previous = performance.now();
  accumulator = 0;
});

match = reset();
fit();
requestAnimationFrame((now) => {
  previous = now;
  frame(now);
});
