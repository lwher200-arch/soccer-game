// pitch.js — draws the striped pitch, line markings, goals with nets, the crowd in the stands and falling confetti.
import { PITCH, GOAL_HALF, GOAL_DEPTH, W, clamp } from './config.js';

export function makeCrowd(rng) {
  const dots = [];
  const palette = ['#f2c14e', '#e4572e', '#7fb069', '#4ea5d9', '#f6f0e6', '#c86dd7', '#ef6461', '#9bc4bc'];
  for (let row = 0; row < 3; row++) {
    for (let x = 24; x < W - 20; x += 17) {
      dots.push({ x: x + rng() * 6, y: 64 + row * 13, c: palette[Math.floor(rng() * palette.length)], p: rng() * 6.28, stand: 0 });
      dots.push({ x: x + rng() * 6, y: 706 + row * 13, c: palette[Math.floor(rng() * palette.length)], p: rng() * 6.28, stand: 1 });
    }
  }
  return dots;
}

export function drawStands(ctx, state) {
  ctx.fillStyle = '#17283f';
  ctx.fillRect(0, 54, W, 50);
  ctx.fillRect(0, 698, W, 50);
  const bounce = 1.5 + state.crowdExcite * 7;
  for (const d of state.crowd) {
    const y = d.y + Math.abs(Math.sin(state.time * (3 + state.crowdExcite * 5) + d.p)) * -bounce;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, y, 4.6, 0, 6.283);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(11,21,38,0.85)';
  ctx.fillRect(W / 2 - 205, 86, 410, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER LEAGUE · FIVE-A-SIDE NIGHTS', W / 2, 99);
}

export function drawPitch(ctx, state) {
  ctx.fillStyle = '#0d3d22';
  ctx.fillRect(0, 104, W, 598);
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#2f9e44' : '#27853a';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 74, 0, 6.283);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 5, 0, 6.283);
  ctx.fill();
  drawBox(ctx, PITCH.x, 1);
  drawBox(ctx, PITCH.x + PITCH.w, -1);
  drawCornerArcs(ctx);
  drawGoal(ctx, PITCH.x, -1);
  drawGoal(ctx, PITCH.x + PITCH.w, 1);
}

function drawBox(ctx, lineX, dir) {
  const boxW = 150;
  const boxH = 290;
  const top = PITCH.y + PITCH.h / 2 - boxH / 2;
  ctx.strokeRect(dir > 0 ? lineX : lineX - boxW, top, boxW, boxH);
  const smallW = 62;
  const smallH = 160;
  ctx.strokeRect(dir > 0 ? lineX : lineX - smallW, PITCH.y + PITCH.h / 2 - smallH / 2, smallW, smallH);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(lineX + dir * 104, PITCH.y + PITCH.h / 2, 4.5, 0, 6.283);
  ctx.fill();
}

function drawCornerArcs(ctx) {
  const r = 16;
  const corners = [
    [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI], [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ];
  for (const [x, y, start] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, r, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, lineX, dir) {
  const midY = PITCH.y + PITCH.h / 2;
  const x0 = dir > 0 ? lineX : lineX - GOAL_DEPTH;
  ctx.fillStyle = 'rgba(240,248,255,0.22)';
  ctx.fillRect(x0, midY - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x0 + (GOAL_DEPTH / 4) * i, midY - GOAL_HALF);
    ctx.lineTo(x0 + (GOAL_DEPTH / 4) * i, midY + GOAL_HALF);
    ctx.stroke();
  }
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(x0, midY - GOAL_HALF + (GOAL_HALF * 2 / 8) * i);
    ctx.lineTo(x0 + GOAL_DEPTH, midY - GOAL_HALF + (GOAL_HALF * 2 / 8) * i);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeRect(x0, midY - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
}

export function spawnConfetti(state, count) {
  const palette = ['#ffd43b', '#ff6b6b', '#4dabf7', '#69db7c', '#e599f7', '#ffffff'];
  for (let i = 0; i < count; i++) {
    state.confetti.push({
      x: 120 + state.rng() * (W - 240), y: 60 + state.rng() * 90,
      vx: (state.rng() - 0.5) * 60, vy: 90 + state.rng() * 130,
      rot: state.rng() * 6.28, vr: (state.rng() - 0.5) * 9,
      c: palette[Math.floor(state.rng() * palette.length)], life: 2.6 + state.rng(),
    });
  }
}

export function updateConfetti(state, dt) {
  for (const p of state.confetti) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
    p.vx *= 0.99;
  }
  state.confetti = state.confetti.filter((p) => p.life > 0 && p.y < 720);
}

export function drawConfetti(ctx, state) {
  for (const p of state.confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.c;
    ctx.fillRect(-5, -2.5, 10, 5);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
