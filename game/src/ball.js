// ball.js — ball physics with rolling friction, shot height for the pseudo-3D arc, a fading trail, and ball drawing.
import { clamp } from './config.js';

export function createBall() {
  return { x: 640, y: 400, vx: 0, vy: 0, z: 0, vz: 0, spin: 0, trail: [] };
}

export function kickBall(state, vx, vy, lift) {
  const b = state.ball;
  b.vx = vx; b.vy = vy; b.vz = lift || 0;
  b.trail.length = 0;
  state.sfx.push('kick');
}

export function updateBall(state, dt) {
  const b = state.ball;
  const owner = state.players.find((p) => p.id === state.ownerId);
  if (owner && !state.shooting) {
    const ahead = 17;
    b.x = owner.x + Math.cos(owner.facing) * ahead;
    b.y = owner.y + Math.sin(owner.facing) * ahead;
    b.vx = owner.vx; b.vy = owner.vy; b.z = 0; b.vz = 0;
    b.spin += dt * 6 * owner.moving;
    b.trail.length = 0;
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  if (speed > 0) {
    const friction = b.z > 1 ? 60 : 260;
    const next = Math.max(0, speed - friction * dt);
    b.vx = (b.vx / speed) * next;
    b.vy = (b.vy / speed) * next;
    b.spin += dt * speed * 0.045;
  }
  if (b.z > 0 || b.vz > 0) {
    b.z += b.vz * dt;
    b.vz -= 620 * dt;
    if (b.z <= 0) { b.z = 0; b.vz = 0; }
  }
  b.trail.push({ x: b.x, y: b.y, z: b.z });
  if (b.trail.length > 26) b.trail.shift();
}

export function drawBallTrail(ctx, state) {
  const b = state.ball;
  if (b.trail.length < 3) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(b.trail[0].x, b.trail[0].y - b.trail[0].z);
  for (const t of b.trail) ctx.lineTo(t.x, t.y - t.z);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < b.trail.length; i += 3) {
    const t = b.trail[i];
    ctx.globalAlpha = 0.12 + (i / b.trail.length) * 0.25;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z, 5, 0, 6.283);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function drawPassGuide(ctx, state) {
  const g = state.passGuide;
  if (!g || g.t <= 0) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,224,102,0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.moveTo(g.x1, g.y1);
  ctx.lineTo(g.x2, g.y2);
  ctx.stroke();
  ctx.setLineDash([]);
  const a = Math.atan2(g.y2 - g.y1, g.x2 - g.x1);
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.moveTo(g.x2, g.y2);
  ctx.lineTo(g.x2 - Math.cos(a - 0.45) * 16, g.y2 - Math.sin(a - 0.45) * 16);
  ctx.lineTo(g.x2 - Math.cos(a + 0.45) * 16, g.y2 - Math.sin(a + 0.45) * 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawBall(ctx, state) {
  const b = state.ball;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x + b.z * 0.35, b.y + 6, 9 + b.z * 0.04, 4.5, 0, 0, 6.283);
  ctx.fill();
  const y = b.y - b.z;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(b.x, y, 9, 0, 6.283);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#222222';
  for (let i = 0; i < 5; i++) {
    const a = b.spin + (i * 6.283) / 5;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 5, y + Math.sin(a) * 5, 2.1, 0, 6.283);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(b.x, y, 2.4, 0, 6.283);
  ctx.fill();
}

export function ballSpeed(state) {
  return Math.sqrt(state.ball.vx * state.ball.vx + state.ball.vy * state.ball.vy);
}

export function settleLooseBall(state) {
  if (ballSpeed(state) < 24 && state.ball.z === 0) {
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.shooting = false;
  }
  state.ball.x = clamp(state.ball.x, -40, 1320);
  state.ball.y = clamp(state.ball.y, 40, 760);
}
