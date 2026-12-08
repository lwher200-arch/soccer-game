// shots.js — deterministic screenshot staging: poses real match states (a charged shot in a crowded box, a free kick with the pass chain that won it, a goal, full time with the league table) for the entry screenshots.
import { pitchPoint } from './config.js';
import { spawnConfetti, updateConfetti } from './pitch.js';
import { showBanner } from './match.js';
import { leagueTeam } from './league.js';

function setPlayer(state, team, num, x, y, facing) {
  const p = state.players.find((q) => q.team === team && q.num === num);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.facing = facing;
  p.moving = 0; p.dive = 0; p.celebrate = 0;
  return p;
}

function basePositions(state) {
  setPlayer(state, 'red', 1, 96, 400, 0);
  setPlayer(state, 'red', 4, 420, 478, -0.4);
  setPlayer(state, 'red', 8, 640, 298, 0.2);
  setPlayer(state, 'red', 11, 700, 522, -0.2);
  setPlayer(state, 'red', 9, 880, 402, 0);
  setPlayer(state, 'blue', 1, 1186, 398, Math.PI);
  setPlayer(state, 'blue', 4, 1006, 302, Math.PI);
  setPlayer(state, 'blue', 8, 770, 436, Math.PI);
  setPlayer(state, 'blue', 11, 826, 252, Math.PI);
  setPlayer(state, 'blue', 9, 520, 362, Math.PI);
}

function arcTrail(state, x1, y1, x2, y2, endZ) {
  state.ball.trail.length = 0;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    state.ball.trail.push({
      x: x1 + (x2 - x1) * t,
      y: y1 + (y2 - y1) * t,
      z: endZ * Math.pow(t, 0.65) + Math.sin(t * Math.PI) * 10,
    });
  }
}

export function stageShot(state, name) {
  state.frozen = true;
  state.shotMode = name;
  state.time = 12.5;
  state.paused = false;
  state.help = false;
  state.confetti = [];
  state.passChain = [];
  state.crowdExcite = 0.25;
  basePositions(state);
  if (name === 'cover') stageCover(state);
  else if (name === 'buildup') stageBuildup(state);
  else if (name === 'goal') stageGoal(state);
  else if (name === 'fulltime') stageFulltime(state);
  else stageCover(state);
}

function stageCover(state) {
  state.mode = 'play';
  state.score = { red: 1, blue: 1 };
  state.half = 2;
  state.halfTime = (67 - 45) / 45 * 60;
  // A crowded attacking third: the shot has just left the boot, the keeper is at full stretch.
  const shooter = setPlayer(state, 'red', 9, 905, 400, -0.05);
  shooter.moving = 1;
  setPlayer(state, 'red', 11, 836, 472, -0.35).moving = 1;
  setPlayer(state, 'red', 8, 766, 326, 0.25);
  setPlayer(state, 'red', 4, 640, 446, 0.1);
  setPlayer(state, 'red', 1, 118, 402, 0);
  const keeper = setPlayer(state, 'blue', 1, 1164, 344, Math.PI);
  keeper.dive = 0.95;
  setPlayer(state, 'blue', 4, 1012, 332, Math.PI).moving = 1;
  setPlayer(state, 'blue', 8, 958, 456, Math.PI);
  setPlayer(state, 'blue', 11, 884, 262, Math.PI);
  setPlayer(state, 'blue', 9, 700, 384, Math.PI);
  state.activeId = shooter.id;
  state.ownerId = null;
  state.shooting = true;
  state.lastTouch = 'red';
  state.combo = 3;
  state.passChain = [
    { x: 640, y: 446, n: 1, t: 3 },
    { x: 766, y: 326, n: 2, t: 3 },
    { x: 836, y: 472, n: 3, t: 3 },
  ];
  state.ball.x = 1052; state.ball.y = 368; state.ball.z = 48; state.ball.vz = 60;
  state.ball.vx = 720; state.ball.vy = -80;
  arcTrail(state, 922, 398, 1052, 368, 48);
  state.charge = { active: true, v: 0.82 };
  state.passGuide = null;
  state.caption = 'Hold K to charge your shot';
  state.crowdExcite = 0.6;
}

function stageBuildup(state) {
  // A free kick won by a three-pass move: the chain markers show 1 -> 2 -> 3, the wall is set,
  // a defender presses the taker, and the dashed guide bends toward the far corner.
  state.mode = 'play';
  state.score = { red: 1, blue: 0 };
  state.half = 2;
  state.halfTime = (54 - 45) / 45 * 60;
  const taker = setPlayer(state, 'red', 8, 768, 362, 0.05);
  setPlayer(state, 'red', 9, 918, 296, -0.2).moving = 1;
  setPlayer(state, 'red', 11, 706, 478, -0.3);
  setPlayer(state, 'red', 4, 540, 452, 0.15);
  setPlayer(state, 'red', 1, 110, 404, 0);
  setPlayer(state, 'blue', 4, 858, 336, Math.PI);
  setPlayer(state, 'blue', 8, 860, 364, Math.PI);
  setPlayer(state, 'blue', 11, 858, 392, Math.PI);
  setPlayer(state, 'blue', 9, 690, 318, Math.PI).moving = 1;
  setPlayer(state, 'blue', 1, 1186, 396, Math.PI);
  state.activeId = taker.id;
  state.ownerId = taker.id;
  state.shooting = false;
  state.passTargetId = null;
  state.combo = 3;
  state.passChain = [
    { x: 540, y: 452, n: 1, t: 3 },
    { x: 706, y: 478, n: 2, t: 3 },
    { x: 744, y: 398, n: 3, t: 3 },
  ];
  state.ball.x = 788; state.ball.y = 364; state.ball.z = 0;
  state.ball.vx = 0; state.ball.vy = 0;
  state.ball.trail.length = 0;
  state.passGuide = { x1: 788, y1: 364, x2: 1192, y2: 336, t: 9 };
  state.caption = 'Free kick — bend it round the wall';
  state.crowdExcite = 0.45;
}

function stageGoal(state) {
  state.mode = 'goal';
  state.modeTimer = 2.4;
  state.score = { red: 2, blue: 1 };
  state.half = 2;
  state.halfTime = (68 - 45) / 45 * 60;
  const scorer = setPlayer(state, 'red', 9, 1046, 438, 0.2);
  scorer.celebrate = 2.4;
  setPlayer(state, 'red', 8, 860, 320, 0.3).celebrate = 2.4;
  setPlayer(state, 'red', 11, 900, 540, -0.2).celebrate = 2.4;
  const keeper = setPlayer(state, 'blue', 1, 1188, 462, Math.PI);
  keeper.dive = 0.8;
  state.activeId = scorer.id;
  state.ownerId = null;
  state.shooting = false;
  state.ball.x = 1224; state.ball.y = 408; state.ball.z = 8;
  state.ball.vx = 0; state.ball.vy = 0;
  state.ball.trail.length = 0;
  state.crowdExcite = 1;
  spawnConfetti(state, 170);
  for (let i = 0; i < 10; i++) updateConfetti(state, 0.14);
  showBanner(state, 'GOAL!', 'Ember FC score — 2–1', 9);
  state.caption = 'The crowd goes wild';
}

function stageFulltime(state) {
  state.mode = 'fulltime';
  state.score = { red: 2, blue: 1 };
  state.half = 2;
  state.halfTime = 60;
  // Matchday two is in the books: Ember beat Verdant and top the table before the Crimson decider.
  state.opponent = leagueTeam('verdant');
  state.league.matchday = 2;
  state.league.table.ember = { key: 'ember', p: 2, w: 2, d: 0, l: 0, gf: 4, ga: 1, pts: 6 };
  state.league.table.crimson = { key: 'crimson', p: 2, w: 1, d: 0, l: 1, gf: 3, ga: 2, pts: 3 };
  state.league.table.harbour = { key: 'harbour', p: 2, w: 0, d: 1, l: 1, gf: 1, ga: 3, pts: 1 };
  state.league.table.verdant = { key: 'verdant', p: 2, w: 0, d: 1, l: 1, gf: 1, ga: 3, pts: 1 };
  state.league.lastOther = { home: 'harbour', away: 'crimson', homeGoals: 0, awayGoals: 2 };
  state.stats.red = { shots: 7, passes: 19, fouls: 2, tackles: 6, saves: 3 };
  state.stats.blue = { shots: 5, passes: 14, fouls: 3, tackles: 5, saves: 4 };
  state.stats.possRed = 58;
  state.stats.possBlue = 42;
  const centre = pitchPoint(0.5, 0.5);
  state.ball.x = centre.x; state.ball.y = centre.y; state.ball.z = 0;
  state.ball.trail.length = 0;
  state.crowdExcite = 0.7;
  spawnConfetti(state, 110);
  for (let i = 0; i < 8; i++) updateConfetti(state, 0.14);
  state.caption = '';
}

export function drawShotCaption(ctx, state) {
  if (!state.caption) return;
  ctx.save();
  ctx.font = 'bold 24px system-ui, sans-serif';
  const w = ctx.measureText(state.caption).width + 44;
  ctx.fillStyle = 'rgba(7,17,34,0.88)';
  ctx.beginPath();
  ctx.roundRect(640 - w / 2, 700, w, 40, 20);
  ctx.fill();
  ctx.strokeStyle = '#ffe066';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe066';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.caption, 640, 721);
  ctx.restore();
}
