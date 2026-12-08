// The decisions the two teams make: who chases the ball, where the rest of the shape stands, which
// teammate a pass should find, when a shot is on, and where the keeper should be. Pure functions of
// the match state — every one of them returns a target or a choice and changes nothing.
import { PITCH, CENTRE, GOAL, PLAY, BALL, clamp, distance } from './config.js';
import { nearestOf } from './squads.js';

/** The goal a team attacks, as a point on the goal line. */
export function goalPoint(team) {
  return { x: team.direction > 0 ? PITCH.x + PITCH.w : PITCH.x, y: CENTRE.y };
}

/** The goal a team defends. */
export function ownGoalPoint(team) {
  return { x: team.direction > 0 ? PITCH.x : PITCH.x + PITCH.w, y: CENTRE.y };
}

export function opponentsOf(match, team) {
  return match.teams[team.id === 'home' ? 'away' : 'home'];
}

/** The closest opponent to a point, or null. */
export function nearestOpponent(match, team, point) {
  return nearestOf(opponentsOf(match, team), point);
}

/** How close the nearest opponent is to a player: his space. */
export function pressureOn(match, team, player) {
  const foe = nearestOpponent(match, team, player);
  return foe ? distance(foe, player) : 999;
}

/**
 * The player who goes for the ball: the nearest outfield player, and the keeper only when the ball
 * has come into his own area, so the keeper does not wander upfield chasing a loose pass.
 */
export function chooseChaser(team, ball) {
  const own = ownGoalPoint(team);
  const keeper = team.players.find((player) => player.isKeeper);
  const keeperNeeded = distance(ball, own) < 190;
  let best = null;
  let bestDistance = Infinity;
  for (const player of team.players) {
    if (player.isKeeper && !keeperNeeded) continue;
    const d = distance(player, ball);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  if (!best) best = keeper;
  return best;
}

/** Where a chaser should run to meet a moving ball rather than chase where it has already been. */
export function interceptPoint(ball) {
  const lead = ball.z > 4 ? 0.34 : 0.18;
  return { x: ball.x + ball.vx * lead, y: ball.y + ball.vy * lead };
}

/**
 * Where a player stands when he is not the one going for the ball: his place in the 4-4-2, pulled
 * towards the ball and pushed up the pitch when his team has it.
 */
export function shapeTarget(player, team, ball) {
  const hasBall = ball.owner ? ball.owner.team === team.id : false;
  const pull = PLAY.shape;
  const push = hasBall ? 42 : -26;
  const along = player.baseX + (ball.x - player.baseX) * pull + team.direction * push;
  const across = player.baseY + (ball.y - player.baseY) * (pull + 0.12);
  return {
    x: clamp(along, PITCH.x + 20, PITCH.x + PITCH.w - 20),
    y: clamp(across, PITCH.y + 24, PITCH.y + PITCH.h - 24),
  };
}

/** The keeper holds his line between the ball and the middle of his goal, and comes out for a ball in the box. */
export function keeperTarget(team, ball) {
  const line = ownGoalPoint(team);
  const inward = team.direction;
  const inBox = Math.abs(ball.x - line.x) < 210 && Math.abs(ball.y - CENTRE.y) < 190;
  const depth = ball.owner && ball.owner.team !== team.id && inBox ? 46 : inBox ? 30 : 20;
  const x = line.x + inward * depth;
  const y = clamp(
    CENTRE.y + (ball.y - CENTRE.y) * 0.46,
    CENTRE.y - GOAL.mouth / 2 - 4,
    CENTRE.y + GOAL.mouth / 2 + 4,
  );
  return { x, y };
}

/**
 * The best pass: a teammate further up the pitch, in space, not too far and not too square. Each
 * candidate is scored on the ground it gains, the room around him, and the length of the pass; a
 * pass into a crowd or back to the keeper scores nothing.
 */
export function choosePassTarget(team, carrier, match) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of team.players) {
    if (mate === carrier || mate.isKeeper) continue;
    const d = distance(carrier, mate);
    if (d < 52 || d > 520) continue;
    const gained = (mate.x - carrier.x) * team.direction;
    const room = Math.min(pressureOn(match, team, mate), 220);
    const score = gained * 0.62 + room * 1.25 - d * 0.42;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** How good a shot is from here: 0 when it is not on at all, 1 from the penalty spot. */
export function shotQuality(carrier, team) {
  const goal = goalPoint(team);
  const d = distance(carrier, goal);
  const reach = 350;
  if (d > reach) return 0;
  const angle = Math.abs(Math.atan2(goal.y - carrier.y, Math.abs(goal.x - carrier.x)));
  const angleScore = clamp(1 - angle / 1.15, 0, 1);
  return clamp((1 - d / (reach + 40)) * (0.55 + angleScore * 0.45), 0, 1);
}

/** Where the man on the ball should run: at the goal, veering off the nearest defender in his way. */
export function dribbleTarget(carrier, team, match) {
  const goal = goalPoint(team);
  const foe = nearestOpponent(match, team, carrier);
  if (!foe || distance(foe, carrier) > 130) return goal;
  const ahead = (foe.x - carrier.x) * team.direction > 0;
  if (!ahead) return goal;
  const side = Math.sign(carrier.y - foe.y) || 1;
  return {
    x: goal.x - team.direction * 40,
    y: clamp(goal.y + side * 120, PITCH.y + 30, PITCH.y + PITCH.h - 30),
  };
}

/** Whether the ball is close enough for a player to take it, and low enough to be controlled. */
export function canTake(player, ball) {
  return ball.z < 24 && distance(player, ball) < PLAY.controlRange + BALL.radius;
}
