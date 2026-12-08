// main.js — Ember League main loop and player control.
//
// Design notes for the reader:
// - Passing builds attacks: the ball travels with lead and flight time, receivers run onto it,
//   defenders can intercept, and three completed passes in a row earn a combo shot bonus, so
//   organised build-up beats chasing the ball. Numbered markers trace the pass chain (1 -> 2 -> 3)
//   where each pass was played, and pressing defenders carry a chevron toward the carrier.
// - Stamina is a real resource: sprinting and pressing drain it, tired players run slower and
//   tackle worse, and it only recovers when a player eases off.
// - Tactics react to the score and say so on the pitch: corner badges read PRESS HIGH, SIT DEEP,
//   PUSH UP or MID BLOCK as the game state changes, and the scoreboard explains the consequence.
// - Every match sits inside a four-team mini league: three matchdays against Harbour, Verdant and
//   Crimson (each in its own colours), the other fixture simulated at full time, a live table on
//   the menu and full-time screens, and a champion crowned after matchday three.
// - Feedback is everywhere: a dense crowd bounces and throws confetti on goals, keepers dive with
//   motion lines and deflect shots, the ball arcs with a separated shadow on charged shots (the
//   charge arc around the shooter shows the percentage), and synthesized whistles, kicks, cheers
//   and a goal horn mark every event.
// - A match is two 60-second halves on a 0-90' clock, with throw-ins, corners, goal kicks,
//   free kicks with a wall, a half-time statistics break and a full-time result screen.
import { W, H, clamp, dist } from './config.js';
import { drawStands, drawPitch, drawConfetti, updateConfetti } from './pitch.js';
import { drawPlayers, movePlayerToward, formationHome } from './players.js';
import { updateBall, drawBall, drawBallTrail, drawPassGuide, drawPassChain, settleLooseBall } from './ball.js';
import { SoundBank } from './audio.js';
import { InputState } from './input.js';
import {
  createMatchState, beginMatch, beginSecondHalf, ownerOf, playerById,
  doPass, doShoot, doTackle, checkPickup, checkGoalkeeperSave, checkGoalAndBounds,
  advanceMatchClock,
} from './match.js';
import { updateAI, bestPassReceiver } from './ai.js';
import {
  drawScoreboard, drawBottomBar, drawBanner, drawCountdown, drawMenu, drawHalftime,
  drawFulltime, drawHelp, drawPaused, drawTacticBadges, MENU_BUTTONS, CONTINUE_BUTTON, AGAIN_BUTTON, pointInRect,
} from './hud.js';
import { stageShot, drawShotCaption } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261208;
const state = createMatchState(seed);
const input = new InputState(canvas);
const sound = new SoundBank();
let prevShootKey = false;
let framesRendered = 0;

const shotName = params.get('shot');
if (shotName) stageShot(state, shotName);

window.__game = {
  state,
  startMatch: (d) => beginMatch(state, d ?? 1),
  secondHalf: () => beginSecondHalf(state),
  setHalfTime: (sec) => { state.halfTime = sec; },
  pass: () => tryPlayerPass(),
  shoot: (power) => { const o = ownerOf(state); if (o && o.team === 'red') doShoot(state, o, power ?? 0.8, 0); },
  forceRedGoal: () => {
    const fw = state.players.find((p) => p.team === 'red' && p.role === 'FW');
    state.lastShooterId = fw.id;
    state.lastTouch = 'red';
    state.ball.x = 1218; state.ball.y = 400; state.ball.z = 0;
    state.mode = 'play';
    checkGoalAndBounds(state);
  },
};

function tryPlayerPass(aimX, aimY) {
  const owner = ownerOf(state);
  if (!owner || owner.team !== 'red') return false;
  const receiver = bestPassReceiver(state, owner, aimX, aimY);
  return receiver ? doPass(state, owner, receiver) : false;
}

function autoSwitchActive() {
  const owner = ownerOf(state);
  if (owner && owner.team === 'red') { state.activeId = owner.id; return; }
  if (state.charge.active) return;
  const reds = state.players.filter((p) => p.team === 'red' && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y));
  if (reds[0]) state.activeId = reds[0].id;
}

function cycleActive() {
  const reds = state.players.filter((p) => p.team === 'red' && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y));
  const idx = reds.findIndex((p) => p.id === state.activeId);
  state.activeId = reds[(idx + 1) % reds.length].id;
  sound.play('click');
}

function updatePlayerControl(dt) {
  autoSwitchActive();
  const active = playerById(state, state.activeId);
  if (!active) return;
  if (input.wasPressed(' ')) cycleActive();
  const vec = input.moveVector();
  const sprinting = input.down('l', 'shift') && active.stamina > 0.16;
  const speed = (sprinting ? 262 : 192) * (0.74 + 0.26 * active.stamina) * (active.stumble > 0 ? 0.35 : 1);
  if (vec.x !== 0 || vec.y !== 0) {
    active.x = clamp(active.x + vec.x * speed * dt, 78, 1202);
    active.y = clamp(active.y + vec.y * speed * dt, 116, 684);
    active.vx = vec.x * speed;
    active.vy = vec.y * speed;
    active.facing = Math.atan2(vec.y, vec.x);
    active.moving = 1;
    active.runPhase += dt * (sprinting ? 15 : 11);
    if (sprinting) active.stamina = clamp(active.stamina - dt * 0.2, 0.12, 1);
  } else {
    active.vx = 0; active.vy = 0; active.moving = 0;
  }
  const owner = ownerOf(state);
  if (input.wasPressed('j')) {
    if (owner && owner.team === 'red' && owner.id === active.id) {
      const aim = (vec.x !== 0 || vec.y !== 0)
        ? [active.x + vec.x * 320, active.y + vec.y * 320] : [undefined, undefined];
      tryPlayerPass(aim[0], aim[1]);
    } else if (owner && owner.team === 'blue') {
      doTackle(state, active);
    }
  }
  if (input.mouse.clicked && owner && owner.team === 'red') {
    tryPlayerPass(input.mouse.x, input.mouse.y);
  }
  const shootKey = input.down('k');
  if (shootKey && owner && owner.team === 'red' && owner.id === active.id) {
    state.charge.active = true;
    state.charge.v = clamp(state.charge.v + dt / 0.85, 0, 1);
  }
  if (prevShootKey && !shootKey && state.charge.active) {
    const o = ownerOf(state);
    if (o && o.team === 'red') doShoot(state, o, state.charge.v, vec.y * 58);
    state.charge.active = false;
    state.charge.v = 0;
  }
  prevShootKey = shootKey;
}

function driftToHomes(dt, speed) {
  for (const p of state.players) {
    if (p.celebrate > 0) continue;
    if (state.mode === 'restart' && p.id === state.ownerId) continue;
    const home = formationHome(state, p);
    movePlayerToward(p, home.x, home.y, speed, dt);
  }
}

function handleScreenInput() {
  if (input.wasPressed('m')) { sound.muted = !sound.muted; }
  if (input.wasPressed('h')) { state.help = !state.help; sound.play('click'); }
  if (input.wasPressed('p') && state.mode === 'play') { state.paused = !state.paused; }
  if (state.mode === 'menu') {
    if (input.wasPressed('1')) beginMatch(state, 0);
    else if (input.wasPressed('2')) beginMatch(state, 1);
    else if (input.wasPressed('3')) beginMatch(state, 2);
    else if (input.wasPressed('enter')) beginMatch(state, state.difficulty);
    if (input.mouse.clicked) {
      const b = MENU_BUTTONS.find((btn) => pointInRect(input.mouse.x, input.mouse.y, btn));
      if (b) beginMatch(state, b.diff);
    }
  } else if (state.mode === 'halftime') {
    if (input.wasPressed('enter') || (input.mouse.clicked && pointInRect(input.mouse.x, input.mouse.y, CONTINUE_BUTTON))) {
      beginSecondHalf(state);
    }
  } else if (state.mode === 'fulltime') {
    if (input.wasPressed('enter') || (input.mouse.clicked && pointInRect(input.mouse.x, input.mouse.y, AGAIN_BUTTON))) {
      beginMatch(state, state.difficulty);
    }
  }
}

function update(dt) {
  if (state.frozen) {
    state.time += dt;
    input.clearFrame();
    return;
  }
  state.time += dt;
  if (input.pressed.size > 0 || input.mouse.clicked) sound.ensureStarted();
  handleScreenInput();
  if (!state.paused && !state.help) {
    advanceMatchClock(state, dt);
    if (state.mode === 'play') {
      updatePlayerControl(dt);
      updateAI(state, dt);
      updateBall(state, dt);
      settleLooseBall(state);
      checkPickup(state);
      checkGoalkeeperSave(state);
      checkGoalAndBounds(state);
    } else if (state.mode === 'goal') {
      driftToHomes(dt, 90);
      updateBall(state, dt);
    } else if (state.mode === 'countdown' || state.mode === 'restart') {
      driftToHomes(dt, 150);
      updateBall(state, dt);
    }
    updateConfetti(state, dt);
  }
  while (state.sfx.length) sound.play(state.sfx.shift());
  input.clearFrame();
}

function render() {
  ctx.clearRect(0, 0, W, H);
  drawStands(ctx, state);
  drawPitch(ctx, state);
  drawTacticBadges(ctx, state);
  drawPassGuide(ctx, state);
  drawBallTrail(ctx, state);
  drawPlayers(ctx, state);
  drawPassChain(ctx, state);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  drawBottomBar(ctx, state);
  if (!['menu', 'halftime', 'fulltime'].includes(state.mode)) drawBanner(ctx, state);
  drawCountdown(ctx, state);
  if (state.mode === 'menu') drawMenu(ctx, state);
  if (state.mode === 'halftime') drawHalftime(ctx, state);
  if (state.mode === 'fulltime') drawFulltime(ctx, state);
  drawHelp(ctx, state);
  drawPaused(ctx, state);
  drawShotCaption(ctx, state);
  framesRendered += 1;
  if (state.shotMode && framesRendered >= 3) window.__shotReady = true;
  if (statusEl && framesRendered % 30 === 0) {
    statusEl.textContent = `Ember ${state.score.red}, ${state.opponent ? state.opponent.name : 'Harbour'} ${state.score.blue}, mode ${state.mode}`;
  }
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.033);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
