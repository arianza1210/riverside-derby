// The ball: how it rolls, how it flies and how it is drawn. Rolling loses speed to the turf, a lofted
// ball rises and drops under gravity and bounces, and while it is in the air a dashed arc shows the
// path it is on. A short trail of where it has just been is kept so a pass or a shot reads as motion,
// and a shadow on the turf shrinks as the ball climbs.
import { BALL, PALETTE, clamp } from './config.js';

export function createBall(x, y) {
  return {
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null,
    lastTouch: null,
    trail: [],
    launch: null,
    spin: 0,
    inNet: false,
  };
}

/** Put the ball at the feet of the player who has it, a little ahead of him in the way he faces. */
export function holdBall(ball, player) {
  const fx = player.facing.x;
  const fy = player.facing.y;
  const len = Math.hypot(fx, fy) || 1;
  ball.x = player.x + (fx / len) * 21;
  ball.y = player.y + (fy / len) * 21;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.inNet = false;
  if (player.team) ball.lastTouch = player;
}

/** Remember where the ball is, keeping only the last few steps: the trail behind a moving ball. */
export function pushTrail(ball) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  while (ball.trail.length > BALL.maxTrail) ball.trail.shift();
}

/** Fill the trail between two points, bowed upwards a little: used to stage a frame mid-pass. */
export function fillTrail(ball, from, to, count, lift) {
  ball.trail.length = 0;
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    ball.trail.push({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
      z: Math.sin(t * Math.PI) * (lift ?? 0),
    });
  }
}

/** One physics step for a ball nobody is carrying: roll or fly, slow down, land and bounce. */
export function stepBall(ball, dt) {
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.z <= 0 && speed < 2) {
    ball.vx = 0;
    ball.vy = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 60) {
        ball.vz = -ball.vz * BALL.bounce;
      } else {
        ball.vz = 0;
      }
    }
  }
  const drag = ball.z > 0 ? BALL.airDrag : BALL.rollDrag;
  const damp = Math.exp(-drag * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  if (Math.hypot(ball.vx, ball.vy) > 40 || ball.z > 1) pushTrail(ball);
}

/** Where a flying ball will come down, as the ground point under it. */
function landingOf(ball) {
  const g = BALL.gravity;
  const vz = ball.vz;
  const time = (vz + Math.sqrt(Math.max(0, vz * vz + 2 * g * ball.z))) / g;
  return { x: ball.x + ball.vx * time, y: ball.y + ball.vy * time };
}

/** The trail, faint and thinning, with the height each point was at. */
export function drawTrail(ctx, ball) {
  const trail = ball.trail;
  if (trail.length < 3) return;
  ctx.save();
  ctx.lineCap = 'round';
  // A tapered streak: thin and faint where the ball has been, solid where it is now.
  for (let i = 1; i < trail.length; i += 1) {
    const share = i / (trail.length - 1);
    const from = trail[i - 1];
    const to = trail[i];
    ctx.strokeStyle = `rgba(255,255,255,${0.08 + share * 0.30})`;
    ctx.lineWidth = 1.5 + share * 7;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y - from.z);
    ctx.lineTo(to.x, to.y - to.z);
    ctx.stroke();
  }
  for (let i = 1; i < trail.length; i += 2) {
    const point = trail[i];
    const share = i / (trail.length - 1);
    ctx.globalAlpha = share * share * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z, 2 + share * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A dashed arc from where a lofted ball was struck to where it will land. */
export function drawArc(ctx, ball) {
  if (ball.z < 5 || !ball.launch) return;
  const land = landingOf(ball);
  const dx = land.x - ball.launch.x;
  const dy = land.y - ball.launch.y;
  const len = Math.hypot(dx, dy);
  if (len < 30) return;
  const bow = clamp(ball.z * 1.1, 10, 64);
  const cx = (ball.launch.x + land.x) / 2 - (dy / len) * bow;
  const cy = (ball.launch.y + land.y) / 2 + (dx / len) * bow;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(ball.launch.x, ball.launch.y);
  ctx.quadraticCurveTo(cx, cy, land.x, land.y);
  ctx.stroke();
  ctx.restore();
}

/** The ball itself: a small white sphere with a dark pentagon, lifted by its height above the turf. */
export function drawBall(ctx, ball) {
  const r = BALL.radius;
  const lift = ball.z;
  ctx.save();
  // The shadow stays on the ground and shrinks as the ball climbs.
  ctx.fillStyle = `rgba(0,0,0,${0.34 - Math.min(0.18, lift * 0.004)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + 1.5, ball.y + 3, r * (1 - Math.min(0.45, lift * 0.008)), r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  const x = ball.x;
  const y = ball.y - lift;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fbfdff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,32,26,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // A centre pentagon and five dots around it: a ball seen from above.
  ctx.fillStyle = '#16211c';
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const angle = ball.spin + (i * Math.PI * 2) / 5 - Math.PI / 2;
    const px = x + Math.cos(angle) * 2.9;
    const py = y + Math.sin(angle) * 2.9;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const angle = ball.spin + (i * Math.PI * 2) / 5 + Math.PI / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * 5.1, y + Math.sin(angle) * 5.1, 1.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
