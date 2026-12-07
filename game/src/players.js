// players.js — builds both five-a-side squads, computes formation homes that shift with the ball, and draws each player.
import { FORMATION, TEAMS, pitchPoint, clamp } from './config.js';

export function createPlayers() {
  const players = [];
  let id = 0;
  for (const teamKey of ['red', 'blue']) {
    for (const slot of FORMATION) {
      const u = teamKey === 'red' ? slot.u : 1 - slot.u;
      const home = pitchPoint(u, slot.v);
      players.push({
        id: id++, team: teamKey, role: slot.role, num: slot.num,
        homeU: u, homeV: slot.v, x: home.x, y: home.y, vx: 0, vy: 0,
        facing: teamKey === 'red' ? 0 : Math.PI, runPhase: 0, moving: 0,
        stamina: 1, dive: 0, celebrate: 0, stumble: 0, kickCd: 0, aiTimer: 0,
        tx: home.x, ty: home.y,
      });
    }
  }
  return players;
}

export function resetKickoffPositions(state, kickoffTeam) {
  for (const p of state.players) {
    const home = pitchPoint(p.homeU, p.homeV);
    p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0; p.dive = 0; p.celebrate = 0; p.stumble = 0;
    p.facing = p.team === 'red' ? 0 : Math.PI;
  }
  const taker = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  const centre = pitchPoint(0.5, 0.5);
  taker.x = centre.x - TEAMS[kickoffTeam].attack * 18;
  taker.y = centre.y;
  state.ball.x = centre.x; state.ball.y = centre.y;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0;
  state.ball.trail.length = 0;
  state.ownerId = taker.id;
  state.lastTouch = kickoffTeam;
  state.combo = 0;
  state.passTargetId = null;
  state.shooting = false;
  if (kickoffTeam === 'red') state.activeId = taker.id;
}

export function formationHome(state, player) {
  const ballU = clamp((state.ball.x - 70) / 1140, 0, 1);
  const ballV = clamp((state.ball.y - 108) / 584, 0, 1);
  let shift = (ballU - 0.5) * 0.16;
  const diff = state.score.red - state.score.blue;
  if (player.team === 'blue') {
    if (diff < 0) shift -= 0.05;
    if (diff > 0) shift += 0.05;
  } else {
    if (diff < 0) shift += 0.04;
    if (diff > 0) shift -= 0.03;
  }
  const u = clamp(player.homeU + shift, 0.03, 0.97);
  const v = clamp(player.homeV + (ballV - 0.5) * 0.14, 0.06, 0.94);
  return pitchPoint(u, v);
}

export function drawPlayers(ctx, state) {
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, state, p);
}

function drawPlayer(ctx, state, p) {
  const team = TEAMS[p.team];
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 15, 5.5, 0, 0, 6.283);
  ctx.fill();
  if (p.id === state.activeId && state.mode === 'play') {
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 21 + Math.sin(state.time * 6) * 1.6, 0, 6.283);
    ctx.stroke();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 34);
    ctx.lineTo(p.x - 7, p.y - 45);
    ctx.lineTo(p.x + 7, p.y - 45);
    ctx.closePath();
    ctx.fill();
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.dive > 0) {
    ctx.rotate(p.facing);
    ctx.scale(1.4, 0.82);
  }
  drawLegs(ctx, p);
  ctx.fillStyle = team.shirt;
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, 6.283);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = team.trim;
  ctx.fillRect(-14, -3, 28, 6);
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(0, 0, 5.6, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 10);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(Math.cos(p.facing) * 12, Math.sin(p.facing) * 12);
  ctx.lineTo(Math.cos(p.facing) * 19, Math.sin(p.facing) * 19);
  ctx.stroke();
  if (p.celebrate > 0) {
    ctx.strokeStyle = team.shirt;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, -4); ctx.lineTo(-17, -16);
    ctx.moveTo(8, -4); ctx.lineTo(17, -16);
    ctx.stroke();
  }
  ctx.restore();
  if (p.id === state.activeId && state.mode === 'play') drawStaminaPip(ctx, p);
}

function drawLegs(ctx, p) {
  if (p.moving <= 0.05) return;
  const swing = Math.sin(p.runPhase) * 8;
  ctx.strokeStyle = '#1b263b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-5, 8); ctx.lineTo(-5 + swing * 0.5, 16);
  ctx.moveTo(5, 8); ctx.lineTo(5 - swing * 0.5, 16);
  ctx.stroke();
}

function drawStaminaPip(ctx, p) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(p.x - 18, p.y - 27, 36, 6);
  ctx.fillStyle = p.stamina > 0.3 ? '#69db7c' : '#ff6b6b';
  ctx.fillRect(p.x - 17, p.y - 26, 34 * clamp(p.stamina, 0, 1), 4);
}

export function movePlayerToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 4) { p.vx = 0; p.vy = 0; p.moving = 0; return; }
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  p.vx = (dx / d) * speed;
  p.vy = (dy / d) * speed;
  p.facing = Math.atan2(dy, dx);
  p.moving = 1;
  p.runPhase += dt * 11;
}
