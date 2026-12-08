// players.js — builds both five-a-side squads, computes formation homes that shift with the ball, and draws each player with pressing chevrons, dive motion lines and the shot-charge arc.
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
  state.passChain = [];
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
  const team = p.team === 'blue' && state.opponent ? state.opponent : TEAMS[p.team];
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 16, 19, 7, 0, 0, 6.283);
  ctx.fill();
  drawPressingArrow(ctx, state, p);
  if (p.id === state.activeId && state.mode === 'play') {
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 25 + Math.sin(state.time * 6) * 1.8, 0, 6.283);
    ctx.stroke();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 40);
    ctx.lineTo(p.x - 8, p.y - 52);
    ctx.lineTo(p.x + 8, p.y - 52);
    ctx.closePath();
    ctx.fill();
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.dive > 0) {
    drawDiveMotionLines(ctx, p);
    ctx.rotate(p.facing);
    ctx.scale(1.5, 0.85);
  }
  drawLegs(ctx, p);
  ctx.fillStyle = team.shirt;
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 16.5, 0, 6.283);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = team.trim;
  ctx.fillRect(-16.5, -3.5, 33, 7);
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(0, 0, 6.6, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 11.5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(Math.cos(p.facing) * 14, Math.sin(p.facing) * 14);
  ctx.lineTo(Math.cos(p.facing) * 22, Math.sin(p.facing) * 22);
  ctx.stroke();
  if (p.celebrate > 0) {
    ctx.strokeStyle = team.shirt;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-9, -5); ctx.lineTo(-20, -19);
    ctx.moveTo(9, -5); ctx.lineTo(20, -19);
    ctx.stroke();
  }
  ctx.restore();
  if (p.id === state.activeId && state.mode === 'play') {
    drawStaminaPip(ctx, p);
    if (state.charge.active) drawChargeArc(ctx, state, p);
  }
}

// A chevron from the nearest closing defender toward the ball carrier, so pressing reads at a glance.
function drawPressingArrow(ctx, state, p) {
  if (state.mode !== 'play' || p.role === 'GK' || state.ownerId === null || state.ownerId === p.id) return;
  const owner = state.players.find((q) => q.id === state.ownerId);
  if (!owner || owner.team === p.team) return;
  const d = Math.sqrt((owner.x - p.x) ** 2 + (owner.y - p.y) ** 2);
  if (d > 160 || d < 30) return;
  const nearest = state.players
    .filter((q) => q.team === p.team && q.role !== 'GK')
    .sort((a, b) => Math.hypot(owner.x - a.x, owner.y - a.y) - Math.hypot(owner.x - b.x, owner.y - b.y))[0];
  if (!nearest || nearest.id !== p.id) return;
  const a = Math.atan2(owner.y - p.y, owner.x - p.x);
  const sx = p.x + Math.cos(a) * 24;
  const sy = p.y + Math.sin(a) * 24;
  const ex = p.x + Math.cos(a) * Math.min(58, d - 24);
  const ey = p.y + Math.sin(a) * Math.min(58, d - 24);
  ctx.save();
  ctx.strokeStyle = p.team === 'blue' ? 'rgba(255,107,107,0.95)' : 'rgba(255,224,102,0.95)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.beginPath();
  ctx.moveTo(ex + Math.cos(a) * 10, ey + Math.sin(a) * 10);
  ctx.lineTo(ex - Math.cos(a - 0.5) * 11, ey - Math.sin(a - 0.5) * 11);
  ctx.lineTo(ex - Math.cos(a + 0.5) * 11, ey - Math.sin(a + 0.5) * 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Speed lines trailing a diving keeper, drawn in the keeper's local (rotated) frame.
function drawDiveMotionLines(ctx, p) {
  ctx.save();
  ctx.rotate(p.facing);
  ctx.strokeStyle = 'rgba(255,224,102,0.95)';
  ctx.lineWidth = 3.5;
  for (const off of [-11, 0, 11]) {
    ctx.beginPath();
    ctx.moveTo(-36, off);
    ctx.lineTo(-58 - Math.abs(off), off);
    ctx.stroke();
  }
  ctx.restore();
}

// The shot-charge arc around the shooter, labelled with the charge percentage.
function drawChargeArc(ctx, state, p) {
  const v = state.charge.v;
  ctx.save();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 32, -Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = v > 0.75 ? '#ff6b6b' : '#ffd43b';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 32, -Math.PI / 2, -Math.PI / 2 + v * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0b1526';
  const label = `SHOT ${Math.round(v * 100)}%`;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 16;
  ctx.beginPath();
  ctx.roundRect(p.x - w / 2, p.y - 72, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#ffe066';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, p.x, p.y - 60);
  ctx.restore();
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
  ctx.fillRect(p.x - 20, p.y - 33, 40, 6);
  ctx.fillStyle = p.stamina > 0.3 ? '#69db7c' : '#ff6b6b';
  ctx.fillRect(p.x - 19, p.y - 32, 38 * clamp(p.stamina, 0, 1), 4);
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
