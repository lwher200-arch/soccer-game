// shots.js — deterministic screenshot staging: poses real match states (a charged shot, a pass build-up, a goal, full time) for the entry screenshots.
import { pitchPoint } from './config.js';
import { spawnConfetti, updateConfetti } from './pitch.js';
import { showBanner } from './match.js';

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
  const shooter = setPlayer(state, 'red', 9, 888, 404, -0.08);
  shooter.moving = 1;
  const keeper = setPlayer(state, 'blue', 1, 1182, 356, Math.PI);
  keeper.dive = 0.9;
  state.activeId = shooter.id;
  state.ownerId = null;
  state.shooting = true;
  state.lastTouch = 'red';
  state.combo = 3;
  state.ball.x = 1036; state.ball.y = 380; state.ball.z = 44; state.ball.vz = 60;
  state.ball.vx = 700; state.ball.vy = -70;
  arcTrail(state, 906, 402, 1036, 380, 44);
  state.charge = { active: true, v: 0.82 };
  state.passGuide = null;
  state.caption = 'Hold K to charge your shot';
  state.crowdExcite = 0.55;
}

function stageBuildup(state) {
  state.mode = 'play';
  state.score = { red: 0, blue: 0 };
  state.half = 1;
  state.halfTime = 23 / 45 * 60;
  const passer = setPlayer(state, 'red', 8, 516, 354, 0.1);
  const receiver = setPlayer(state, 'red', 9, 772, 298, -0.15);
  receiver.moving = 1;
  setPlayer(state, 'red', 11, 560, 540, -0.3);
  setPlayer(state, 'red', 4, 350, 430, 0);
  setPlayer(state, 'blue', 8, 660, 470, Math.PI);
  setPlayer(state, 'blue', 9, 428, 252, Math.PI);
  setPlayer(state, 'blue', 11, 700, 210, Math.PI);
  setPlayer(state, 'blue', 4, 940, 380, Math.PI);
  state.activeId = receiver.id;
  state.ownerId = null;
  state.shooting = false;
  state.passTargetId = receiver.id;
  state.combo = 3;
  state.ball.x = 636; state.ball.y = 330; state.ball.z = 0;
  state.ball.vx = 420; state.ball.vy = -80;
  arcTrail(state, 534, 352, 636, 330, 0);
  state.passGuide = { x1: 534, y1: 352, x2: 762, y2: 302, t: 9 };
  state.caption = '3-pass combo: shot power +';
}

function stageGoal(state) {
  state.mode = 'goal';
  state.modeTimer = 2.4;
  state.score = { red: 2, blue: 1 };
  state.half = 2;
  state.halfTime = (68 - 45) / 45 * 60;
  const scorer = setPlayer(state, 'red', 9, 1046, 438, 0.2);
  scorer.celebrate = 2.4;
  setPlayer(state, 'red', 8, 860, 320, 0.3);
  setPlayer(state, 'red', 11, 900, 540, -0.2);
  const keeper = setPlayer(state, 'blue', 1, 1188, 462, Math.PI);
  keeper.dive = 0.8;
  state.activeId = scorer.id;
  state.ownerId = null;
  state.shooting = false;
  state.ball.x = 1224; state.ball.y = 408; state.ball.z = 8;
  state.ball.vx = 0; state.ball.vy = 0;
  state.ball.trail.length = 0;
  state.crowdExcite = 1;
  spawnConfetti(state, 90);
  for (let i = 0; i < 10; i++) updateConfetti(state, 0.14);
  showBanner(state, 'GOAL!', 'Ember FC score — 2–1', 9);
  state.caption = 'The crowd goes wild';
}

function stageFulltime(state) {
  state.mode = 'fulltime';
  state.score = { red: 2, blue: 1 };
  state.half = 2;
  state.halfTime = 60;
  state.stats.red = { shots: 7, passes: 19, fouls: 2, tackles: 6, saves: 3 };
  state.stats.blue = { shots: 5, passes: 14, fouls: 3, tackles: 5, saves: 4 };
  state.stats.possRed = 58;
  state.stats.possBlue = 42;
  const centre = pitchPoint(0.5, 0.5);
  state.ball.x = centre.x; state.ball.y = centre.y; state.ball.z = 0;
  state.ball.trail.length = 0;
  state.crowdExcite = 0.7;
  spawnConfetti(state, 50);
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
