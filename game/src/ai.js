// ai.js — computer players: red teammates hold formation and support runs, Harbour press, block lanes, counter and shoot, and both keepers track and dive.
import { TEAMS, clamp, dist, goalCenter } from './config.js';
import { formationHome, movePlayerToward } from './players.js';
import { ownerOf, playerById, doPass, doShoot, doTackle, difficultyOf } from './match.js';

export function updateAI(state, dt) {
  if (state.mode !== 'play') return;
  const owner = ownerOf(state);
  updateGoalkeepers(state, dt);
  updateRedTeammates(state, dt, owner);
  updateBlueTeam(state, dt, owner);
  chaseLooseBall(state, dt, owner);
}

function speedFor(state, p, sprinting) {
  const base = p.role === 'GK' ? 190 : sprinting ? 212 : 168;
  const diff = p.team === 'blue' ? difficultyOf(state).aiSpeed : 1;
  return base * diff * (0.74 + 0.26 * p.stamina) * (p.stumble > 0 ? 0.35 : 1);
}

function updateGoalkeepers(state, dt) {
  for (const gk of state.players.filter((p) => p.role === 'GK')) {
    if (state.ownerId === gk.id) {
      gk.aiTimer -= dt;
      if (gk.aiTimer <= 0) {
        const mates = state.players.filter((p) => p.team === gk.team && p.role !== 'GK');
        mates.sort((a, b) => dist(a.x, a.y, gk.x, gk.y) - dist(b.x, b.y, gk.x, gk.y));
        doPass(state, gk, mates[0]);
        gk.aiTimer = 1;
      }
      continue;
    }
    const ownGoal = goalCenter(gk.team === 'red' ? 'blue' : 'red');
    const lineX = ownGoal.x + (gk.team === 'red' ? 20 : -20);
    const ballDist = Math.abs(state.ball.x - ownGoal.x);
    const advance = clamp((320 - ballDist) / 320, 0, 1) * 34;
    const tx = lineX + (gk.team === 'red' ? advance : -advance);
    const ty = clamp(state.ball.y, ownGoal.y - 74, ownGoal.y + 74);
    const threat = state.shooting && Math.abs(state.ball.x - ownGoal.x) < 260;
    if (threat) gk.dive = Math.max(gk.dive, 0.3);
    movePlayerToward(gk, tx, ty, speedFor(state, gk, threat), dt);
    gk.facing = Math.atan2(state.ball.y - gk.y, state.ball.x - gk.x);
  }
}

function updateRedTeammates(state, dt, owner) {
  for (const p of state.players.filter((x) => x.team === 'red' && x.role !== 'GK')) {
    if (p.id === state.activeId) continue;
    if (p.id === state.passTargetId) {
      movePlayerToward(p, state.ball.x + state.ball.vx * 0.12, state.ball.y + state.ball.vy * 0.12, speedFor(state, p, true), dt);
      continue;
    }
    const home = formationHome(state, p);
    let tx = home.x;
    let ty = home.y;
    if (owner && owner.team === 'red' && p.role === 'FW') {
      tx = clamp(owner.x + 150, home.x, 1120);
      ty = clamp(home.y + (state.ball.y < 400 ? -70 : 70), 150, 650);
    }
    if (owner && owner.team === 'blue') {
      tx = home.x - 30;
    }
    movePlayerToward(p, tx, ty, speedFor(state, p, false), dt);
    p.facing = Math.atan2(state.ball.y - p.y, state.ball.x - p.x);
  }
}

function updateBlueTeam(state, dt, owner) {
  const blues = state.players.filter((p) => p.team === 'blue' && p.role !== 'GK');
  if (owner && owner.team === 'blue') {
    blueCarrier(state, dt, owner);
    for (const p of blues) {
      if (p.id === owner.id) continue;
      if (p.id === state.passTargetId) {
        movePlayerToward(p, state.ball.x, state.ball.y, speedFor(state, p, true), dt);
        continue;
      }
      const home = formationHome(state, p);
      const tx = clamp(home.x - 90, 120, home.x);
      movePlayerToward(p, tx, home.y, speedFor(state, p, false), dt);
    }
    return;
  }
  const sorted = [...blues].sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y));
  const presser = sorted[0];
  const blocker = sorted[1];
  for (const p of blues) {
    if (p.id === state.passTargetId) {
      movePlayerToward(p, state.ball.x, state.ball.y, speedFor(state, p, true), dt);
      continue;
    }
    if (p.id === presser.id && owner && owner.team === 'red') {
      p.stamina = clamp(p.stamina - dt * 0.05, 0.15, 1);
      movePlayerToward(p, owner.x, owner.y, speedFor(state, p, true), dt);
      if (dist(p.x, p.y, owner.x, owner.y) < 40 && p.kickCd <= 0) doTackle(state, p);
      continue;
    }
    if (p.id === blocker.id && owner && owner.team === 'red') {
      const mates = state.players.filter((x) => x.team === 'red' && x.id !== owner.id && x.role !== 'GK')
        .sort((a, b) => b.x - a.x);
      const lane = mates[0];
      if (lane) {
        movePlayerToward(p, (owner.x + lane.x) / 2, (owner.y + lane.y) / 2, speedFor(state, p, false), dt);
        continue;
      }
    }
    const home = formationHome(state, p);
    movePlayerToward(p, home.x, home.y, speedFor(state, p, false), dt);
    p.facing = Math.atan2(state.ball.y - p.y, state.ball.x - p.x);
  }
}

function blueCarrier(state, dt, carrier) {
  const goal = goalCenter('blue');
  carrier.aiTimer -= dt;
  const weave = Math.sin(state.time * 2.4 + carrier.id) * 46;
  movePlayerToward(carrier, goal.x + 10, clamp(goal.y + weave, 170, 630), speedFor(state, carrier, false) * 0.94, dt);
  if (carrier.aiTimer > 0) return;
  carrier.aiTimer = difficultyOf(state).reaction + state.rng() * 0.2;
  const distGoal = dist(carrier.x, carrier.y, goal.x, goal.y);
  const nearestRed = Math.min(...state.players.filter((p) => p.team === 'red' && p.role !== 'GK')
    .map((p) => dist(p.x, p.y, carrier.x, carrier.y)));
  if (distGoal < 310 && Math.abs(carrier.y - goal.y) < 230) {
    const aim = (state.rng() - 0.5) * 2 * difficultyOf(state).shotAim;
    doShoot(state, carrier, 0.55 + state.rng() * 0.4, aim);
    return;
  }
  if (nearestRed < 78) {
    const mates = state.players.filter((p) => p.team === 'blue' && p.id !== carrier.id && p.role !== 'GK')
      .sort((a, b) => a.x - b.x);
    const open = mates.find((m) => Math.min(...state.players.filter((p) => p.team === 'red')
      .map((p) => dist(p.x, p.y, m.x, m.y))) > 60) || mates[0];
    if (open) doPass(state, carrier, open);
  }
}

function chaseLooseBall(state, dt, owner) {
  if (owner || state.shooting) return;
  const blues = state.players.filter((p) => p.team === 'blue' && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y));
  if (blues[0] && blues[0].id !== state.passTargetId) {
    movePlayerToward(blues[0], state.ball.x, state.ball.y, speedFor(state, blues[0], true), dt);
  }
  const target = playerById(state, state.passTargetId);
  if (target && target.team === 'blue') {
    movePlayerToward(target, state.ball.x + state.ball.vx * 0.1, state.ball.y + state.ball.vy * 0.1, speedFor(state, target, true), dt);
  }
}

export function bestPassReceiver(state, passer, aimX, aimY) {
  const mates = state.players.filter((p) => p.team === passer.team && p.id !== passer.id && p.role !== 'GK');
  if (!mates.length) return null;
  if (aimX !== undefined) {
    mates.sort((a, b) => dist(a.x, a.y, aimX, aimY) - dist(b.x, b.y, aimX, aimY));
    return mates[0];
  }
  const dir = TEAMS[passer.team].attack;
  mates.sort((a, b) => {
    const scoreA = dist(a.x, a.y, passer.x, passer.y) - (a.x - passer.x) * dir * 0.55;
    const scoreB = dist(b.x, b.y, passer.x, passer.y) - (b.x - passer.x) * dir * 0.55;
    return scoreA - scoreB;
  });
  return mates[0];
}
