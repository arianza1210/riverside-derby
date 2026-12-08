// The four deterministic frames behind ?shot=<name>&seed=1. Each one builds the match the frame is
// about with the real engine's own objects — the same pitch, squads, ball and HUD the keyboard drives —
// and then places the moment: nothing is drawn that the running game could not draw. The same seed
// always gives the same frame, so every screenshot is reproducible from shots.json.
import { CENTRE, PITCH, clamp } from './config.js';
import { PHASE, setupKickoff } from './rules.js';
import { fillTrail } from './ball.js';

export const SHOT_NAMES = ['1-kickoff', '2-attack', '3-goal', '4-fulltime'];

/** A player by club and shirt number. */
function player(match, teamId, number) {
  return match.teams[teamId].players.find((entry) => entry.number === number);
}

function put(entry, x, y, facing) {
  entry.x = clamp(x, PITCH.x - 24, PITCH.x + PITCH.w + 24);
  entry.y = clamp(y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
  entry.vx = 0;
  entry.vy = 0;
  entry.tx = entry.x;
  entry.ty = entry.y;
  if (facing) entry.facing = { x: facing[0], y: facing[1] };
  return entry;
}

/** Lay a whole team out by shirt number: [x, y, facing] for each player, so a frame can be composed. */
function lineup(match, teamId, spots) {
  for (const entry of match.teams[teamId].players) {
    const spot = spots[entry.number];
    if (spot) put(entry, spot[0], spot[1], spot[2]);
  }
}

/** The cover: kickoff, both sides in their 4-4-2, the ball on the centre spot, 0 – 0 at 00:00. */
function kickoff(match) {
  setupKickoff(match, 'home');
  match.clock = 0;
  match.half = 1;
  match.phase = PHASE.KICKOFF;
  match.phaseT = 0.35;
  match.anim = 1.4;
  match.score = { home: 0, away: 0 };
  match.shots = { home: 0, away: 0 };
  match.onTarget = { home: 0, away: 0 };
  match.poss = { home: 0, away: 0 };
  match.controlled = player(match, 'home', 9);
  match.ball.x = CENTRE.x;
  match.ball.y = CENTRE.y;
  match.ball.z = 0;
  match.ball.owner = null;
}

/** A striker on the edge of the box, two men running off him, the keeper off his line. */
function attack(match) {
  match.half = 1;
  match.clock = 34 * 60 + 18;
  match.phase = PHASE.PLAY;
  match.phaseT = 0;
  match.anim = 4.6;
  match.score = { home: 1, away: 0 };
  match.shots = { home: 9, away: 3 };
  match.onTarget = { home: 5, away: 1 };
  match.poss = { home: 62, away: 38 };

  // Northport have pushed up: the back four on halfway, the midfield on the edge of the box.
  lineup(match, 'home', {
    1: [152, 392, [1, 0]],
    2: [520, 180, [1, 0.2]],
    5: [548, 300, [1, 0]],
    6: [548, 480, [1, 0]],
    3: [520, 600, [1, -0.2]],
    7: [1085, 268, [0.9, -0.4]],
    4: [790, 300, [1, 0]],
    8: [800, 470, [1, 0]],
    11: [760, 596, [1, 0]],
    9: [968, 392, [1, 0]],
    10: [912, 320, [1, 0]],
  });

  // Riverside drop into a block, the keeper off his line to narrow the angle.
  lineup(match, 'away', {
    1: [1092, 416, [-1, 0]],
    2: [1100, 214, [-1, 0.3]],
    5: [1044, 340, [-1, 0.2]],
    6: [1042, 446, [-1, -0.2]],
    3: [1090, 566, [-1, 0]],
    7: [944, 236, [-1, 0]],
    4: [952, 350, [-1, 0]],
    8: [956, 460, [-1, 0]],
    11: [936, 548, [-1, 0]],
    9: [760, 316, [-1, 0]],
    10: [790, 470, [-1, 0]],
  });

  const striker = player(match, 'home', 9);
  match.controlled = striker;
  match.ball.owner = striker;
  match.ball.lastTouch = striker;
  match.ball.x = 1004;
  match.ball.y = 392;
  match.ball.z = 0;
  fillTrail(match.ball, { x: 884, y: 412 }, { x: 1000, y: 396 }, 14, 0);

  // Two team-mates making runs: one wide, one inside him.
  player(match, 'home', 7).run = { x: 1150, y: 238 };
  player(match, 'home', 10).run = { x: 1002, y: 302 };
}

/** The ball in the net, the mesh rippling, the keeper on the floor, three men away in celebration. */
function goal(match) {
  match.half = 2;
  match.clock = 88 * 60 + 44;
  match.phase = PHASE.GOAL;
  match.phaseT = 1.15;
  match.anim = 8.2;
  match.score = { home: 2, away: 1 };
  match.shots = { home: 11, away: 5 };
  match.onTarget = { home: 7, away: 2 };
  match.poss = { home: 58, away: 42 };
  match.goalSide = 1;

  lineup(match, 'home', {
    1: [152, 392, [1, 0]],
    2: [600, 200, [1, 0]],
    5: [620, 330, [1, 0]],
    6: [620, 470, [1, 0]],
    3: [600, 590, [1, 0]],
    7: [1004, 372, [-1, -0.5]],
    4: [700, 320, [1, 0]],
    8: [700, 460, [1, 0]],
    11: [1086, 246, [-0.8, -0.6]],
    9: [1058, 320, [-1, -0.4]],
    10: [944, 430, [0.2, 0.9]],
  });

  lineup(match, 'away', {
    1: [1138, 456, [-1, 0]],
    2: [1116, 320, [-1, 0]],
    5: [1128, 240, [-1, 0]],
    6: [1096, 480, [-1, 0]],
    3: [1080, 566, [-1, 0]],
    7: [860, 250, [-1, 0]],
    4: [880, 350, [-1, 0]],
    8: [880, 450, [-1, 0]],
    11: [860, 550, [-1, 0]],
    9: [760, 330, [-1, 0]],
    10: [780, 450, [-1, 0]],
  });

  const net = { x: PITCH.x + PITCH.w + 24, y: 402 };
  match.netRipple = { side: 1, phase: 2.35, strength: 0.9, impact: net.y };

  const ball = match.ball;
  ball.owner = null;
  ball.lastTouch = player(match, 'home', 9);
  ball.x = net.x;
  ball.y = net.y;
  ball.z = 1;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.inNet = true;
  fillTrail(ball, { x: 1052, y: 394 }, { x: net.x - 4, y: net.y }, 16, 30);

  const beaten = player(match, 'away', 1);
  beaten.down = true;
  beaten.angle = -0.55;

  const first = player(match, 'home', 9);
  first.celebrate = 1;
  first.run = { x: 942, y: 268 };
  match.controlled = first;
  const second = player(match, 'home', 7);
  second.celebrate = 1;
  second.run = { x: 902, y: 316 };
  const third = player(match, 'home', 11);
  third.celebrate = 1;
  third.run = { x: 994, y: 196 };
}

/** Full time: the panel over the pitch, 2 – 1, the shots, the possession and the man of the match. */
function fulltime(match) {
  match.half = 2;
  match.clock = 90 * 60;
  match.phase = PHASE.FULLTIME;
  match.finished = true;
  match.anim = 2.0;
  match.score = { home: 2, away: 1 };
  match.shots = { home: 11, away: 5 };
  match.onTarget = { home: 7, away: 2 };
  match.poss = { home: 58, away: 42 };
  match.scorers = [
    { team: 'home', name: 'Vega', number: 9, minute: 34 },
    { team: 'away', name: 'Ruskin', number: 9, minute: 62 },
    { team: 'home', name: 'Vega', number: 9, minute: 88 },
  ];
  match.motm = { team: 'home', name: 'Vega', number: 9, goals: 2 };
  match.controlled = null;
  match.netRipple = null;

  // Everyone still on the pitch, the two blocks at the edges of the frame and a few round the ball.
  lineup(match, 'home', {
    1: [152, 392, [1, 0]],
    2: [252, 200, [1, 0]],
    5: [252, 300, [1, 0]],
    6: [252, 480, [1, 0]],
    3: [252, 584, [1, 0]],
    7: [320, 392, [1, 0]],
    4: [612, 628, [1, 0]],
    8: [466, 634, [1, 0]],
    11: [346, 662, [1, 0]],
    9: [654, 638, [0.6, -0.4]],
    10: [560, 664, [1, 0]],
  });

  lineup(match, 'away', {
    1: [1128, 392, [-1, 0]],
    2: [1028, 200, [-1, 0]],
    5: [1028, 300, [-1, 0]],
    6: [1028, 480, [-1, 0]],
    3: [1028, 584, [-1, 0]],
    4: [980, 392, [-1, 0]],
    7: [896, 636, [-1, 0]],
    8: [770, 632, [-1, 0]],
    11: [846, 660, [-1, 0]],
    9: [742, 664, [-1, 0]],
    10: [884, 614, [-1, 0]],
  });

  const ball = match.ball;
  ball.owner = null;
  ball.x = 700;
  ball.y = 648;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.trail.length = 0;
}

const SCENES = {
  '1-kickoff': kickoff,
  '2-attack': attack,
  '3-goal': goal,
  '4-fulltime': fulltime,
};

/** Build the frame a shot name asks for; an unknown name leaves the kickoff alone. */
export function stageShot(match, name) {
  const scene = SCENES[name];
  if (!scene) return false;
  scene(match);
  return true;
}
