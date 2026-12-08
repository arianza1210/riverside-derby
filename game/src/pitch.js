// The ground the match is played on: the dark surround, the mown pitch with its stripes and chalk
// markings, and the two goals — posts, back bar and a net whose mesh ripples where the ball hit it.
// Drawing only; nothing here reads or changes the match.
import { PITCH, CENTRE, GOAL, MARK, PALETTE, STAGE, seededRandom } from './config.js';

const LINE = 3;
const TAU = Math.PI * 2;

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The dark bowl around the pitch, with a soft glow so the green sits in a stadium rather than on a page. */
export function drawStadium(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  sky.addColorStop(0, '#0a1a14');
  sky.addColorStop(0.55, '#08130f');
  sky.addColorStop(1, '#050d0a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);

  const glow = ctx.createRadialGradient(CENTRE.x, CENTRE.y, 120, CENTRE.x, CENTRE.y, 820);
  glow.addColorStop(0, 'rgba(74,190,124,0.16)');
  glow.addColorStop(0.55, 'rgba(40,120,80,0.07)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);

  // The apron of grass that runs around the playing area, wide enough that the goals stand on grass.
  const pad = 54;
  rounded(ctx, PITCH.x - pad, PITCH.y - pad, PITCH.w + pad * 2, PITCH.h + pad * 2, 12);
  ctx.fillStyle = PALETTE.grassVerge;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** The pitch: mown stripes, the touchlines and goal lines, the circles, boxes, spots and corners. */
export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const bands = 8;
  const band = w / bands;
  for (let i = 0; i < bands; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(x + i * band, y, band + 0.5, h);
  }

  // A little light from above so the far touchline reads before the near one.
  const light = ctx.createLinearGradient(0, y, 0, y + h);
  light.addColorStop(0, 'rgba(255,255,255,0.07)');
  light.addColorStop(0.4, 'rgba(255,255,255,0.01)');
  light.addColorStop(1, 'rgba(0,0,0,0.10)');
  ctx.fillStyle = light;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Touchlines and goal lines.
  ctx.lineWidth = LINE;
  ctx.strokeRect(x + LINE / 2, y + LINE / 2, w - LINE, h - LINE);

  // Halfway line, centre circle and centre spot.
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, y);
  ctx.lineTo(CENTRE.x, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, MARK.circle, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = PALETTE.chalk;
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 4, 0, TAU);
  ctx.fill();

  for (const side of [-1, 1]) {
    const goalLine = side < 0 ? x : x + w;
    const outward = side < 0 ? 1 : -1;
    const boxX = goalLine + outward * MARK.penaltyDepth;
    const sixX = goalLine + outward * MARK.sixDepth;
    const spotX = goalLine + outward * MARK.spot;

    // Penalty area and six-yard box.
    ctx.lineWidth = LINE;
    ctx.beginPath();
    ctx.rect(
      Math.min(goalLine, boxX),
      CENTRE.y - MARK.penaltyWidth / 2,
      MARK.penaltyDepth,
      MARK.penaltyWidth,
    );
    ctx.stroke();
    // The goal area, faintly shaded, so the six-yard box reads as the keeper's own patch.
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    ctx.fillRect(
      Math.min(goalLine, sixX),
      CENTRE.y - MARK.sixWidth / 2,
      MARK.sixDepth,
      MARK.sixWidth,
    );
    ctx.beginPath();
    ctx.rect(
      Math.min(goalLine, sixX),
      CENTRE.y - MARK.sixWidth / 2,
      MARK.sixDepth,
      MARK.sixWidth,
    );
    ctx.stroke();

    // Penalty spot and the D outside the box.
    ctx.fillStyle = PALETTE.chalk;
    ctx.beginPath();
    ctx.arc(spotX, CENTRE.y, 3.5, 0, TAU);
    ctx.fill();
    const spread = Math.acos((MARK.penaltyDepth - MARK.spot) / MARK.circle);
    ctx.lineWidth = LINE;
    ctx.beginPath();
    if (side < 0) ctx.arc(spotX, CENTRE.y, MARK.circle, -spread, spread);
    else ctx.arc(spotX, CENTRE.y, MARK.circle, Math.PI - spread, Math.PI + spread);
    ctx.stroke();
  }

  // Corner arcs, one in each corner of the playing area.
  ctx.lineWidth = LINE;
  const corners = [
    [x, y, 0, Math.PI / 2],
    [x + w, y, Math.PI / 2, Math.PI],
    [x + w, y + h, Math.PI, Math.PI * 1.5],
    [x, y + h, Math.PI * 1.5, TAU],
  ];
  for (const [cx, cy, from, to] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, MARK.corner, from, to);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * The terraces behind each goal: two narrow stands of small coloured dots, fixed by a seed so they never
 * flicker, that jump when the ball goes into the net at their end. Drawn before the pitch, so everything
 * on the field sits in front of them.
 */
const CROWD = (() => {
  const random = seededRandom(20261207);
  const shirts = ['#8f2a3b', '#b8455a', '#2c4f9e', '#3d6bd0', '#d8d3c4', '#8b8272', '#dfa53c', '#20302a'];
  const dots = [];
  for (const side of [-1, 1]) {
    const stripX = side < 0 ? 2 : STAGE.width - 42;
    for (let row = 0; row < 60; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        dots.push({
          x: stripX + 5 + col * 9 + random() * 2.5,
          y: 4 + row * 12 + random() * 3,
          side,
          size: 3.4 + random() * 1.8,
          colour: shirts[Math.floor(random() * shirts.length)],
          alpha: 0.45 + random() * 0.4,
          phase: random() * 6.28,
        });
      }
    }
  }
  return dots;
})();

/** The two stands, and the lift a goal gives the end it went in at. */
export function drawCrowd(ctx, ripple, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(14,34,28,0.92)';
  ctx.fillRect(0, 0, 42, STAGE.height);
  ctx.fillRect(STAGE.width - 42, 0, 42, STAGE.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.lineTo(42, STAGE.height);
  ctx.moveTo(STAGE.width - 42, 0);
  ctx.lineTo(STAGE.width - 42, STAGE.height);
  ctx.stroke();
  for (const dot of CROWD) {
    const jumping = ripple && ripple.side === dot.side && ripple.strength > 0.05;
    const lift = jumping ? Math.sin(time * 9 + dot.phase) * 7 * ripple.strength : 0;
    ctx.globalAlpha = dot.alpha * (jumping ? 1 : 0.8);
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - lift, dot.size, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** A tiny flag at each corner, so the corners read as corners even at a glance. */
export function drawCornerFlags(ctx) {
  const { x, y, w, h } = PITCH;
  const flags = [
    [x - 6, y - 6, 1, 1],
    [x + w + 6, y - 6, -1, 1],
    [x + w + 6, y + h + 6, -1, -1],
    [x - 6, y + h + 6, 1, -1],
  ];
  ctx.save();
  for (const [fx, fy, dx, dy] of flags) {
    ctx.strokeStyle = 'rgba(240,248,244,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + dx * 2, fy + dy * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.moveTo(fx + dx * 2, fy + dy * 2);
    ctx.lineTo(fx + dx * 9, fy + dy * 5);
    ctx.lineTo(fx + dx * 3, fy + dy * 9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * One goal, drawn behind its goal line: the net bag, its mesh, the posts and the back bar. `ripple`
 * is `{ side, phase, impact }` while the ball is settling in the net; the mesh bulges outwards round
 * the point it crossed at and eases back to flat.
 */
/**
 * One goal, drawn as a goal: two posts and a crossbar across the mouth on the goal line, side rails
 * running back to a shallower back bar, and a net of thin strands slung between them that sags in the
 * middle and ripples where the ball went in. The mouth is a solid white line, so the goal is the
 * brightest shape at that end of the pitch even when the frame is shrunk to 768 by 480.
 */
function drawGoal(ctx, side, ripple) {
  const { x, w } = PITCH;
  const goalLine = side < 0 ? x : x + w;
  const dir = side < 0 ? -1 : 1;
  const backX = goalLine + dir * GOAL.depth;
  const top = CENTRE.y - GOAL.mouth / 2;
  const bottom = CENTRE.y + GOAL.mouth / 2;
  const inset = 13;
  const active = ripple && ripple.side === side;
  const impactY = active ? ripple.impact : CENTRE.y;

  /** How far the net is pushed outwards at a point on it, from the ripple round the ball. */
  const push = (py) => {
    if (!active) return 0;
    const reach = Math.exp(-Math.abs(py - impactY) / 58);
    return Math.sin(ripple.phase * 3.6 + py * 0.05) * 20 * reach * ripple.strength;
  };

  /** A point on the net: u runs from the goal line (0) to the back bar (1), v across the mouth. */
  const netX = (u, v) =>
    goalLine + dir * (u * GOAL.depth + Math.sin(Math.PI * v) * 4 * u + push(netY(u, v)) * Math.pow(u, 1.4));
  const netY = (u, v) => top + inset * u + (bottom - top - inset * 2 * u) * v;

  ctx.save();

  // The bag: the shadowed shape the strands are slung inside.
  ctx.beginPath();
  ctx.moveTo(goalLine, top);
  ctx.lineTo(backX, top + inset);
  ctx.lineTo(backX, bottom - inset);
  ctx.lineTo(goalLine, bottom);
  ctx.closePath();
  ctx.fillStyle = PALETTE.netBack;
  ctx.fill();
  ctx.clip();

  // The net: strands running back and strands running across, thin enough to read as a mesh.
  ctx.strokeStyle = 'rgba(238,249,255,0.58)';
  ctx.lineWidth = 1;
  for (let strand = 0; strand <= 11; strand += 1) {
    const v = strand / 11;
    ctx.beginPath();
    for (let step = 0; step <= 10; step += 1) {
      const u = step / 10;
      const px = netX(u, v);
      const py = netY(u, v);
      if (step === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  for (let strand = 0; strand <= 5; strand += 1) {
    const u = strand / 5;
    ctx.beginPath();
    for (let step = 0; step <= 10; step += 1) {
      const v = step / 10;
      const px = netX(u, v);
      const py = netY(u, v);
      if (step === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // The frame: the crossbar across the mouth, the two posts, the back bar and the side rails.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.post;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(goalLine, top);
  ctx.lineTo(backX, top + inset);
  ctx.moveTo(goalLine, bottom);
  ctx.lineTo(backX, bottom - inset);
  ctx.moveTo(backX, top + inset);
  ctx.lineTo(backX, bottom - inset);
  ctx.stroke();

  // The crossbar is the mouth itself: a bright bar between the posts on the goal line.
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(goalLine, top);
  ctx.lineTo(goalLine, bottom);
  ctx.stroke();

  ctx.fillStyle = PALETTE.post;
  for (const py of [top, bottom]) {
    ctx.beginPath();
    ctx.arc(goalLine, py, 5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Both goals, left and right of the pitch. */
export function drawGoals(ctx, ripple) {
  drawGoal(ctx, -1, ripple);
  drawGoal(ctx, 1, ripple);
}
