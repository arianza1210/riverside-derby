// The rules and the state of one match: kickoffs, the running clock, halves and added time, goals and
// the net, throw-ins, goal kicks, corners, full time, and who is on the ball. The teams' movement comes
// from ai.js, the ball's physics from ball.js; this file decides what all of that means.
import { BALL, CENTRE, GOAL, PITCH, PLAY, TIMING, clamp, distance, direction, seededRandom } from './config.js';
import { createTeam, nearestOf } from './squads.js';
import { createBall, holdBall, pushTrail, stepBall } from './ball.js';
import {
  canTake,
  chooseChaser,
  choosePassTarget,
  dribbleTarget,
  goalPoint,
  interceptPoint,
  keeperTarget,
  nearestOpponent,
  ownGoalPoint,
  shapeTarget,
  shotAim,
  shotQuality,
} from './ai.js';

export const PHASE = {
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  HALFTIME: 'halftime',
  FULLTIME: 'fulltime',
};

const other = (teamId) => (teamId === 'home' ? 'away' : 'home');

/** How long the keyboard must be quiet before the AI takes the controlled player back, in seconds. */
const ASSIST_DELAY = 1.5;

/**
 * A fresh match: both squads in their 4-4-2, the ball on the centre spot, the clock at zero. The seed
 * makes the loose-ball decisions and the crowd the same on every run.
 */
export function createMatch(seed) {
  const match = {
    seed,
    random: seededRandom(seed),
    anim: 0,
    clock: 0,
    half: 1,
    addedMinutes: [TIMING.added[0], TIMING.added[1]],
    phase: PHASE.KICKOFF,
    phaseT: 0,
    score: { home: 0, away: 0 },
    shots: { home: 0, away: 0 },
    onTarget: { home: 0, away: 0 },
    poss: { home: 0, away: 0 },
    teams: { home: createTeam('home', 1), away: createTeam('away', -1) },
    ball: createBall(CENTRE.x, CENTRE.y),
    controlled: null,
    idleT: 0,
    kickoffTeam: 'home',
    firstKick: 'home',
    netRipple: null,
    goalSide: 0,
    flash: null,
    scorers: [],
    motm: null,
    finished: false,
  };
  setupKickoff(match, 'home');
  return match;
}

/**
 * Both teams back into shape for a kickoff, the kicker behind the ball and everyone else out of the
 * centre circle, facing the goal they attack.
 */
export function setupKickoff(match, kickingTeam) {
  const ball = match.ball;
  ball.x = CENTRE.x;
  ball.y = CENTRE.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
  ball.launch = null;
  ball.inNet = false;
  ball.trail.length = 0;

  for (const team of Object.values(match.teams)) {
    const own = ownGoalPoint(team);
    for (const player of team.players) {
      player.x = player.isKeeper ? own.x + team.direction * 24 : player.baseX;
      player.y = player.baseY;
      player.tx = player.x;
      player.ty = player.y;
      player.vx = 0;
      player.vy = 0;
      player.facing = { x: team.direction, y: 0 };
      player.run = null;
      player.down = false;
      player.angle = 0;
      player.celebrate = 0;
      player.takeCooldown = 0;
      player.stamina = Math.max(player.stamina, 0.72);
    }
  }

  const kick = match.teams[kickingTeam];
  const wait = match.teams[other(kickingTeam)];
  const strikers = kick.players.filter((player) => player.role === 'FW');
  strikers[0].x = CENTRE.x - kick.direction * 24;
  strikers[0].y = CENTRE.y;
  strikers[1].x = CENTRE.x - kick.direction * 62;
  strikers[1].y = CENTRE.y + 78;
  const waiting = wait.players.filter((player) => player.role === 'FW');
  waiting[0].x = CENTRE.x - wait.direction * 104;
  waiting[0].y = CENTRE.y - 62;
  waiting[1].x = CENTRE.x - wait.direction * 110;
  waiting[1].y = CENTRE.y + 74;

  match.kicker = strikers[0];
  match.kickoffTeam = kickingTeam;
  match.phase = PHASE.KICKOFF;
  match.phaseT = 0;
  match.netRipple = null;
  match.goalSide = 0;
  match.controlled = kickingTeam === 'home' ? strikers[0] : nearestOf(match.teams.home, ball);
}

/** Put the ball down for a restart and hand it to the nearest player of the team that takes it. */
function restart(match, teamId, x, y, text) {
  const ball = match.ball;
  const team = match.teams[teamId];
  ball.x = clamp(x, PITCH.x + 6, PITCH.x + PITCH.w - 6);
  ball.y = clamp(y, PITCH.y + 6, PITCH.y + PITCH.h - 6);
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.launch = null;
  ball.inNet = false;
  ball.trail.length = 0;
  const taker = nearestOf(team, ball);
  taker.x = ball.x - team.direction * 12;
  taker.y = ball.y + 12;
  taker.vx = 0;
  taker.vy = 0;
  taker.takeCooldown = 0;
  ball.owner = taker;
  ball.lastTouch = taker;
  match.flash = { text, t: 1.8 };
}

/** A shot or a pass: the ball leaves the player towards a point, on the ground or lofted over a defender. */
function kick(match, player, aim, kind) {
  const ball = match.ball;
  const team = match.teams[player.team];
  const dir = direction(player, aim);
  const span = distance(player, aim);
  const speed = kind === 'shot' ? BALL.shotSpeed : clamp(span * 2.2, 300, 585);
  const lift = kind === 'shot' ? clamp(span * 0.55, 130, 230) : span > 230 ? clamp(span * 0.9, 150, 300) : 0;

  ball.owner = null;
  ball.lastTouch = player;
  ball.x = player.x + dir.x * 18;
  ball.y = player.y + dir.y * 18;
  ball.z = 0;
  ball.vx = dir.x * speed;
  ball.vy = dir.y * speed;
  ball.vz = lift;
  ball.launch = { x: ball.x, y: ball.y };
  ball.inNet = false;
  ball.trail.length = 0;
  player.facing = dir;
  player.takeCooldown = kind === 'shot' ? 0.55 : 0.35;

  if (kind === 'shot') {
    match.shots[player.team] += 1;
    const goal = goalPoint(team);
    const crossY = player.y + dir.y * ((goal.x - player.x) / (dir.x || 0.0001));
    const mouth = GOAL.mouth / 2 - 2;
    if (Math.abs(crossY - CENTRE.y) < mouth) match.onTarget[player.team] += 1;
  }
}

/** The players a team puts round the scorer while he runs away with his arms up. */
function startCelebration(match, scoringTeam) {
  const team = match.teams[scoringTeam];
  const scorer = match.ball.lastTouch && match.ball.lastTouch.team === scoringTeam ? match.ball.lastTouch : null;
  const near = team.players
    .filter((player) => !player.isKeeper && player !== scorer)
    .sort((a, b) => distance(a, match.ball) - distance(b, match.ball))
    .slice(0, 2);
  if (scorer) {
    scorer.celebrate = 1;
    scorer.run = { x: scorer.x - team.direction * 90, y: scorer.y - 60 };
  }
  for (const player of near) {
    player.celebrate = 1;
    player.run = { x: player.x - team.direction * 70, y: player.y + (player.y < CENTRE.y ? -50 : 50) };
  }
}

/** A goal: the score, the shot count, the net ripple, and the celebration before the restart. */
function scoreGoal(match, scoringTeam, side) {
  const ball = match.ball;
  match.score[scoringTeam] += 1;
  // The shot that scored was already counted as on target when it was struck.
  const scorer = ball.lastTouch && ball.lastTouch.team === scoringTeam ? ball.lastTouch : null;
  match.scorers.push({
    team: scoringTeam,
    name: scorer ? scorer.name : 'Own goal',
    number: scorer ? scorer.number : 0,
    minute: Math.max(1, Math.floor(match.clock / 60)),
  });
  match.netRipple = { side, phase: 0, strength: 1, impact: ball.y };
  match.goalSide = side;
  match.phase = PHASE.GOAL;
  match.phaseT = 0;
  match.ball.owner = null;
  ball.inNet = true;
  ball.vx *= 0.1;
  ball.vy *= 0.1;
  ball.vz = 0;
  ball.z = 0;
  const backX = side < 0 ? PITCH.x - GOAL.depth + 12 : PITCH.x + PITCH.w + GOAL.depth - 12;
  ball.x = clamp(ball.x, PITCH.x - GOAL.depth + 12, PITCH.x + PITCH.w + GOAL.depth - 12);
  ball.y = clamp(ball.y, CENTRE.y - GOAL.mouth / 2 + 8, CENTRE.y + GOAL.mouth / 2 - 8);
  if ((side < 0 && ball.x > backX - 8) || (side > 0 && ball.x < backX + 8)) ball.x = backX;
  startCelebration(match, scoringTeam);
}

/** Full time: the clock stops, the ball is dead and the man of the match is picked from the scorers. */
function endMatch(match) {
  match.phase = PHASE.FULLTIME;
  match.finished = true;
  match.clock = TIMING.full;
  match.ball.owner = null;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.netRipple = null;
  match.controlled = null;
  const tally = new Map();
  for (const goal of match.scorers) {
    const key = `${goal.team}|${goal.name}|${goal.number}`;
    tally.set(key, (tally.get(key) ?? 0) + 1);
  }
  let bestKey = null;
  let bestGoals = 0;
  for (const [key, goals] of tally) {
    if (goals > bestGoals) {
      bestGoals = goals;
      bestKey = key;
    }
  }
  if (bestKey) {
    const [team, name, number] = bestKey.split('|');
    match.motm = { team, name, number: Number(number), goals: bestGoals };
  } else {
    match.motm = { team: 'home', name: match.teams.home.players[9].name, number: 9, goals: 0 };
  }
}

/** Who the keyboard drives: the man on the ball if a team-mate has it, otherwise the nearest team-mate. */
export function pickControlled(match) {
  const ball = match.ball;
  if (ball.owner && ball.owner.team === 'home') return ball.owner;
  return nearestOf(match.teams.home, ball);
}

/** One player's movement towards his target, with acceleration, sprint and stamina. */
function movePlayer(player, dt, sprint, boost = 1) {
  const dx = player.tx - player.x;
  const dy = player.ty - player.y;
  const d = Math.hypot(dx, dy);
  const sprinting = sprint && player.stamina > 0.02 && d > 12;
  const speed = PLAY.speed * boost * (sprinting ? PLAY.sprint : 1) * (0.74 + 0.26 * player.stamina);
  const wanted = d < 3 ? 0 : Math.min(1, d / 26);
  const vx = d < 0.001 ? 0 : (dx / d) * speed * wanted;
  const vy = d < 0.001 ? 0 : (dy / d) * speed * wanted;
  const ease = Math.min(1, PLAY.accel * dt);
  player.vx += (vx - player.vx) * ease;
  player.vy += (vy - player.vy) * ease;
  player.x = clamp(player.x + player.vx * dt, PITCH.x - 8, PITCH.x + PITCH.w + 8);
  player.y = clamp(player.y + player.vy * dt, PITCH.y + 8, PITCH.y + PITCH.h - 8);

  const pace = Math.hypot(player.vx, player.vy);
  if (pace > 10) {
    const fx = player.vx / pace;
    const fy = player.vy / pace;
    player.facing.x += (fx - player.facing.x) * Math.min(1, 12 * dt);
    player.facing.y += (fy - player.facing.y) * Math.min(1, 12 * dt);
  }
  if (sprinting) player.stamina = Math.max(0, player.stamina - PLAY.staminaDrain * dt);
  else player.stamina = Math.min(1, player.stamina + PLAY.staminaReturn * dt);
}

/** The man on the ball, when no human is steering him: dribble, pass under pressure, or shoot. */
function carryByAI(match, team, carrier, dt) {
  carrier.decisionT -= dt;
  const pressure = nearestOpponent(match, team, carrier);
  const pressed = pressure ? distance(pressure, carrier) < 58 : false;
  const quality = shotQuality(carrier, team);

  if (carrier.decisionT <= 0) {
    carrier.decisionT = 0.26 + match.random() * 0.2;
    // With a sight of goal, hit the far corner; pressed but still in range, shoot rather than lose it.
    if (quality > 0.26 || (pressed && quality > 0.14)) {
      kick(match, carrier, shotAim(match, team, carrier, match.random), 'shot');
      return;
    }
    const mate = choosePassTarget(team, carrier, match);
    if (mate) {
      // Under pressure the pass is the out; with time, a team-mate in the box gets a through ball.
      const inBox = distance(mate, goalPoint(team)) < 200;
      if (pressed || (inBox && match.random() < 0.45)) {
        const ahead = { x: mate.x + team.direction * 34, y: mate.y + (match.random() - 0.5) * 20 };
        kick(match, carrier, ahead, 'pass');
        return;
      }
    }
  }
  const target = dribbleTarget(carrier, team, match);
  carrier.tx = target.x;
  carrier.ty = target.y;
}

/** Give the two forwards of a team a run into the box when a team-mate carries the ball forward. */
function setRuns(team, ball) {
  if (!ball.owner || ball.owner.team !== team.id) return;
  const goal = goalPoint(team);
  for (const player of team.players) {
    if (player.role !== 'FW' || player === ball.owner) continue;
    // A forward runs beyond the ball, not only when he is already ahead of it.
    const ahead = (player.baseX - ball.owner.x) * team.direction;
    if (ahead < -220) continue;
    player.run = {
      x: clamp(goal.x - team.direction * 96, PITCH.x + 30, PITCH.x + PITCH.w - 30),
      y: clamp(goal.y + (player.baseY - CENTRE.y) * 0.5, PITCH.y + 40, PITCH.y + PITCH.h - 40),
    };
  }
}

/** One fixed step of the match. `input` is what the keyboard and mouse say this frame. */
export function stepMatch(match, input, dt) {
  match.anim += dt;
  if (match.flash) {
    match.flash.t -= dt;
    if (match.flash.t <= 0) match.flash = null;
  }
  if (match.netRipple) {
    match.netRipple.phase += dt;
    match.netRipple.strength = Math.max(0, match.netRipple.strength - dt * 0.55);
  }
  for (const team of Object.values(match.teams)) {
    for (const player of team.players) {
      if (player.takeCooldown > 0) player.takeCooldown -= dt;
      if (player.celebrate > 0) player.celebrate = Math.max(0, player.celebrate - dt * 0.35);
    }
  }

  if (match.phase === PHASE.FULLTIME) return;

  if (match.phase === PHASE.HALFTIME) {
    match.phaseT += dt;
    if (match.phaseT > TIMING.halftime) {
      match.half = 2;
      match.clock = TIMING.half;
      setupKickoff(match, other(match.firstKick));
    }
    return;
  }

  if (match.phase === PHASE.GOAL) {
    match.phaseT += dt;
    for (const team of Object.values(match.teams)) {
      for (const player of team.players) {
        if (player.run) {
          player.tx = player.run.x;
          player.ty = player.run.y;
          movePlayer(player, dt, false);
        }
      }
    }
    match.ball.z = 0;
    if (match.phaseT > TIMING.celebration) setupKickoff(match, other(match.goalSide > 0 ? 'home' : 'away'));
    return;
  }

  if (match.phase === PHASE.KICKOFF) {
    match.phaseT += dt;
    if (match.phaseT > TIMING.kickoff) {
      match.phase = PHASE.PLAY;
      match.ball.owner = match.kicker;
      match.ball.lastTouch = match.kicker;
    }
    return;
  }

  // ---- the match is being played ----

  match.clock += dt * TIMING.clock;
  const halfEnd = match.half === 1 ? TIMING.half : TIMING.full;
  const added = match.addedMinutes[match.half - 1] * 60;
  if (match.clock >= halfEnd + added) {
    if (match.half === 1) {
      match.clock = TIMING.half;
      match.phase = PHASE.HALFTIME;
      match.phaseT = 0;
      match.ball.owner = null;
      match.ball.vx = 0;
      match.ball.vy = 0;
      return;
    }
    endMatch(match);
    return;
  }

  const ball = match.ball;
  const home = match.teams.home;
  const away = match.teams.away;

  // The human's man: direction from the keys, sprint from shift, pass and shot from space and mouse.
  // When nobody has touched the keyboard for a moment the AI takes him back, so a match left alone is
  // still eleven against eleven rather than a man standing on the ball.
  const controlled = pickControlled(match);
  match.controlled = controlled;
  const mag = Math.hypot(input.dx ?? 0, input.dy ?? 0);
  const driving = mag > 0.01 || Boolean(input.pass) || Boolean(input.shootAt);
  match.idleT = driving ? 0 : match.idleT + dt;
  const assisted = match.idleT > ASSIST_DELAY;
  if (controlled && !assisted) {
    if (mag > 0.01) {
      controlled.tx = controlled.x + (input.dx / mag) * 120;
      controlled.ty = controlled.y + (input.dy / mag) * 120;
    } else {
      controlled.tx = controlled.x;
      controlled.ty = controlled.y;
    }
    if (ball.owner === controlled) {
      if (input.pass) {
        const mate = choosePassTarget(home, controlled, match);
        if (mate) kick(match, controlled, { x: mate.x + home.direction * 30, y: mate.y }, 'pass');
      } else if (input.shootAt) {
        kick(match, controlled, input.shootAt, 'shot');
      }
    }
  }

  setRuns(home, ball);
  setRuns(away, ball);

  for (const team of [home, away]) {
    const chaser = chooseChaser(team, ball);
    const hasBall = ball.owner && ball.owner.team === team.id;
    for (const player of team.players) {
      if (player === controlled && !assisted) continue;
      let sprint = false;
      let boost = 1;
      if (player.isKeeper) {
        const target = keeperTarget(team, ball);
        player.tx = target.x;
        player.ty = target.y;
      } else if (player === ball.owner) {
        carryByAI(match, team, player, dt);
        // The man on the ball runs at full pace when he has the room to break away.
        const shadow = nearestOpponent(match, team, player);
        sprint = !shadow || distance(shadow, player) > 76;
        boost = 1.1;
      } else if (hasBall && player.run) {
        player.tx = player.run.x;
        player.ty = player.run.y;
        sprint = true;
      } else if (player === chaser) {
        const point = interceptPoint(ball);
        player.tx = point.x;
        player.ty = point.y;
        sprint = true;
        // A shade slower than the man with the ball, so a good first touch can break the press.
        boost = 0.86;
      } else {
        const target = shapeTarget(player, team, ball);
        player.tx = target.x;
        player.ty = target.y;
      }
      movePlayer(player, dt, sprint, boost);
    }
  }
  if (controlled && !assisted) movePlayer(controlled, dt, input.sprint);

  // The ball: carried, or rolling and flying on its own.
  if (ball.owner) {
    holdBall(ball, ball.owner);
    pushTrail(ball);
  } else {
    stepBall(ball, dt);
  }

  // A player close enough to a loose ball takes it; a defender close enough to the man on the ball may win it.
  if (!ball.owner) {
    let best = null;
    let bestDistance = Infinity;
    for (const team of [home, away]) {
      for (const player of team.players) {
        if (player.takeCooldown > 0) continue;
        if (!canTake(player, ball)) continue;
        const d = distance(player, ball);
        if (d < bestDistance) {
          bestDistance = d;
          best = player;
        }
      }
    }
    if (best) {
      ball.owner = best;
      ball.lastTouch = best;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      ball.launch = null;
    }
  } else if (ball.owner.takeCooldown <= 0) {
    const carrier = ball.owner;
    const foe = nearestOpponent(match, match.teams[carrier.team], carrier);
    if (foe && foe.takeCooldown <= 0 && distance(foe, carrier) < PLAY.tackleRange && match.random() < dt * 0.9) {
      ball.owner = foe;
      ball.lastTouch = foe;
      carrier.takeCooldown = 0.5;
      match.flash = { text: `TACKLE · ${match.teams[foe.team].name}`, t: 1.1 };
    }
  }

  if (ball.owner) {
    match.poss[ball.owner.team] += dt;
  } else {
    const nearestHome = nearestOf(home, ball);
    const nearestAway = nearestOf(away, ball);
    if (nearestHome && distance(nearestHome, ball) < 46) match.poss.home += dt;
    else if (nearestAway && distance(nearestAway, ball) < 46) match.poss.away += dt;
  }

  // Has the ball crossed a goal line, inside the mouth?
  const mouthTop = CENTRE.y - GOAL.mouth / 2 + 2;
  const mouthBottom = CENTRE.y + GOAL.mouth / 2 - 2;
  const overRight = ball.x > PITCH.x + PITCH.w + BALL.radius;
  const overLeft = ball.x < PITCH.x - BALL.radius;
  if (!ball.owner && ball.y > mouthTop && ball.y < mouthBottom) {
    if (overRight) {
      scoreGoal(match, 'home', 1);
      return;
    }
    if (overLeft) {
      scoreGoal(match, 'away', -1);
      return;
    }
  }

  // Out of play: a throw-in on the touchline, a corner or a goal kick behind the goal line.
  const outside = 42;
  if (ball.y < PITCH.y - 6 || ball.y > PITCH.y + PITCH.h + 6) {
    const takenBy = ball.lastTouch && ball.lastTouch.team === 'home' ? 'away' : 'home';
    restart(match, takenBy, ball.x, clamp(ball.y, PITCH.y + 18, PITCH.y + PITCH.h - 18), 'THROW-IN');
    return;
  }
  if (ball.x > PITCH.x + PITCH.w + outside || ball.x < PITCH.x - outside) {
    const attacking = ball.x > CENTRE.x ? 'home' : 'away';
    const touchedByAttacker = ball.lastTouch && ball.lastTouch.team === attacking;
    if (touchedByAttacker) {
      const cornerY = ball.y < CENTRE.y ? PITCH.y + 26 : PITCH.y + PITCH.h - 26;
      const cornerX = ball.x > CENTRE.x ? PITCH.x + PITCH.w - 26 : PITCH.x + 26;
      restart(match, attacking, cornerX, cornerY, 'CORNER');
    } else {
      const keeper = match.teams[other(attacking)].players.find((player) => player.isKeeper);
      const spot = ownGoalPoint(match.teams[keeper.team]);
      restart(match, keeper.team, spot.x + match.teams[keeper.team].direction * 46, CENTRE.y, 'GOAL KICK');
    }
  }
}
