// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The crowd is precomputed once from a fixed seed, so a frame is the same every run.

import { FIELD, FONT, GOAL, PALETTE, PITCH, PLAYER, BALL, TEAMS } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_GOAL = 'goal';

const CX = PITCH.x + PITCH.width / 2;
const CY = PITCH.y + PITCH.height / 2;
const MOUTH_TOP = CY - GOAL.half;
const MOUTH_BOTTOM = CY + GOAL.half;

const CROWD_COLOURS = ['#e8e4d8', '#d94f4f', '#4f7ed9', '#f2c94c', '#7ed957', '#e88ec2', '#9a7ee8'];
const CONFETTI = ['#f2c94c', '#e0483e', '#2f7fe0', '#ffffff', '#37c978'];

/** Precomputed crowd dots and confetti pieces, fixed once per page load. */
function buildCrowd() {
  const random = createRandom(20261208);
  const dots = [];
  for (let i = 0; i < 900; i += 1) {
    const top = random() < 0.5;
    dots.push({
      x: random() * FIELD.width,
      y: top ? 8 + random() * 44 : FIELD.height - 52 + random() * 44,
      r: 1.6 + random() * 2.2,
      c: CROWD_COLOURS[Math.floor(random() * CROWD_COLOURS.length)],
    });
  }
  const confetti = [];
  for (let i = 0; i < 120; i += 1) {
    confetti.push({
      x: random() * FIELD.width,
      y: random() * 300,
      s: 4 + random() * 6,
      v: 60 + random() * 120,
      c: CONFETTI[Math.floor(random() * CONFETTI.length)],
      ph: random() * Math.PI * 2,
    });
  }
  return { dots, confetti };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = buildCrowd();
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }

  function text(str, x, y, size, colour, weight = 700, align = 'center') {
    ctx.fillStyle = colour;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCrowd(now) {
    ctx.fillStyle = PALETTE.crowd;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillRect(0, FIELD.height - 64, FIELD.width, 64);
    for (const d of crowd.dots) {
      ctx.fillStyle = d.c;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Advertising boards between the stands and the pitch.
    ctx.fillStyle = '#0e2a18';
    ctx.fillRect(0, 64, FIELD.width, 22);
    ctx.fillRect(0, FIELD.height - 86, FIELD.width, 22);
    text('GOLDEN BOOT DERBY  •  AZURE FC vs CRIMSON ROVERS', 26, 75, 13, '#7fb08c', 700, 'left');
    text('make.fun  •  $100 BOUNTY', FIELD.width - 26, 75, 13, '#7fb08c', 700, 'right');
  }

  function drawPitch() {
    // Mow stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.stripeA : PALETTE.stripeB;
      ctx.fillRect(PITCH.x + (PITCH.width / stripes) * i, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    // Goals (nets behind the lines) and their frames.
    for (const side of [-1, 1]) {
      const gx = side === -1 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      ctx.fillStyle = 'rgba(223, 233, 220, 0.16)';
      ctx.fillRect(Math.min(gx, side === -1 ? PITCH.x : PITCH.x + PITCH.width), MOUTH_TOP, GOAL.depth, GOAL.half * 2);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i += 1) {
        const y = MOUTH_TOP + (GOAL.half * 2 * i) / 4;
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + (side === -1 ? -GOAL.depth : GOAL.depth), y);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.line;
      ctx.fillRect(PITCH.x + (side === -1 ? -4 : PITCH.width), MOUTH_TOP - 4, 4, 8);
      ctx.fillRect(PITCH.x + (side === -1 ? -4 : PITCH.width), MOUTH_BOTTOM - 4, 4, 8);
    }
    // Lines.
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    ctx.beginPath();
    ctx.moveTo(CX, PITCH.y);
    ctx.lineTo(CX, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CX, CY, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(CX, CY, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1]) {
      const bx = side === -1 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === -1 ? 1 : -1;
      ctx.strokeRect(Math.min(bx, bx + dir * 148), CY - 132, 148, 264);
      ctx.strokeRect(Math.min(bx, bx + dir * 56), CY - 88, 56, 176);
      ctx.beginPath();
      ctx.arc(bx + dir * 104, CY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx + dir * 148, CY, 62, side === -1 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === -1 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
    }
    // Corner arcs.
    ctx.lineWidth = 2;
    for (const [ax, ay, a0] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
      [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(ax, ay, 14, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function shadow(x, y, r) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.9, r * 0.95, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(p, isControlled, now) {
    const team = TEAMS[p.team];
    const shirt = p.role === 'gk' ? team.keeper : team.shirt;
    shadow(p.x, p.y, PLAYER.radius);
    if (isControlled) {
      ctx.strokeStyle = PALETTE.marker;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 6 + Math.sin(now / 180) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      // A small arrow above the controlled player.
      ctx.fillStyle = PALETTE.marker;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 16);
      ctx.lineTo(p.x - 6, p.y - PLAYER.radius - 26);
      ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(String(p.num), p.x, p.y + 0.5, 13, '#ffffff', 800);
  }

  function drawBall(ball) {
    shadow(ball.x, ball.y, BALL.radius);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 5, ball.y - 3.5, 1.6, 0, Math.PI * 2);
    ctx.arc(ball.x + 5, ball.y - 3.5, 1.6, 0, Math.PI * 2);
    ctx.arc(ball.x - 5, ball.y + 4, 1.6, 0, Math.PI * 2);
    ctx.arc(ball.x + 5, ball.y + 4, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function clockText(clock) {
    return `${Math.min(90, Math.floor(clock))}'`;
  }

  function drawScoreboard(state) {
    const w = 420;
    const x = (FIELD.width - w) / 2;
    const y = 6;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, 52, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text('AZU', x + 52, y + 27, 22, '#7db4f2', 800);
    text(`${state.score.blue}`, x + 118, y + 27, 30, PALETTE.text, 800);
    text('–', x + 160, y + 27, 24, PALETTE.muted, 700);
    text(`${state.score.red}`, x + 202, y + 27, 30, PALETTE.text, 800);
    text('CRI', x + 268, y + 27, 22, '#f0918a', 800);
    ctx.fillStyle = PALETTE.gold;
    roundRect(x + 308, y + 10, 96, 32, 7);
    ctx.fill();
    text(clockText(state.clock), x + 356, y + 27, 20, '#1c2b1f', 800);
  }

  function drawHint() {
    text('WASD / ARROWS move   •   SPACE shoot   •   X pass   •   P pause', FIELD.width / 2, FIELD.height - 74, 14, PALETTE.muted, 600);
  }

  function panel(width, lines, title) {
    const height = 84 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(title, FIELD.width / 2, y + 44, 40, PALETTE.text, 800);
    lines.forEach((line, i) => {
      text(line.text, FIELD.width / 2, y + 96 + i * 30, line.size ?? 17, line.colour ?? PALETTE.muted, line.weight ?? 600);
    });
    return { x, y, width, height };
  }

  function drawGoalBanner(state, now) {
    const team = TEAMS[state.goalTeam];
    // Confetti rain.
    for (const c of crowd.confetti) {
      const y = ((c.y + now * c.v / 1000) % 340) + 60;
      ctx.fillStyle = c.c;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(c.x + Math.sin(now / 300 + c.ph) * 14, y, c.s, c.s * 0.6);
    }
    ctx.globalAlpha = 1;
    const scalePulse = 1 + Math.sin(now / 130) * 0.04;
    ctx.save();
    ctx.translate(FIELD.width / 2, 250);
    ctx.scale(scalePulse, scalePulse);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 92px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 18;
    ctx.fillText('GOAL!', 0, 0);
    ctx.restore();
    text(`${team.name} scores  •  ${state.score.blue} – ${state.score.red}`, FIELD.width / 2, 330, 26, PALETTE.text, 700);
  }

  function draw(state, screen, best, now) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawCrowd(now);
    drawPitch();
    for (const p of state.players) drawPlayer(p, screen === SCREEN_PLAY && state.players.indexOf(p) === state.controlled, now);
    drawBall(state.ball);
    drawScoreboard(state);

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(6, 14, 9, 0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      drawScoreboard(state);
      text('GOLDEN BOOT DERBY', FIELD.width / 2, 250, 64, PALETTE.gold, 800);
      text('Ninety seconds. Five a side. One golden boot.', FIELD.width / 2, 306, 22, PALETTE.text, 600);
      text('You are Azure FC, attacking right. Beat Crimson Rovers before the whistle.', FIELD.width / 2, 338, 18, PALETTE.muted, 600);
      text('WASD / ARROWS — move     SPACE — shoot     X — pass     P — pause', FIELD.width / 2, 400, 18, PALETTE.text, 700);
      const blink = Math.sin(now / 260) > -0.2;
      if (blink) text('PRESS SPACE OR CLICK TO KICK OFF', FIELD.width / 2, 462, 24, PALETTE.marker, 800);
      if (best > 0) text(`Best result: ${best}`, FIELD.width / 2, 508, 16, PALETTE.muted, 600);
    } else if (screen === SCREEN_GOAL) {
      drawGoalBanner(state, now);
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(6, 14, 9, 0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text('PAUSED', FIELD.width / 2, 330, 54, PALETTE.text, 800);
      text('Press P or Space to resume', FIELD.width / 2, 392, 20, PALETTE.muted, 600);
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(6, 14, 9, 0.62)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      const won = state.score.blue > state.score.red;
      const drawn = state.score.blue === state.score.red;
      const result = won ? 'YOU WIN!' : drawn ? 'DRAW' : 'CRIMSON WINS';
      const colour = won ? PALETTE.gold : drawn ? PALETTE.text : '#f0918a';
      panel(620, [
        { text: `${TEAMS.blue.short} ${state.score.blue} – ${state.score.red} ${TEAMS.red.short}`, size: 34, colour: PALETTE.text, weight: 800 },
        { text: result, size: 30, colour, weight: 800 },
        { text: `Shots  ${state.shots.blue} – ${state.shots.red}      Possession  ${possessionPct(state, 'blue')}% – ${possessionPct(state, 'red')}%`, size: 17 },
        ...(best ? [{ text: best, size: 16 }] : []),
        { text: 'Press SPACE to play again', size: 18, colour: PALETTE.marker, weight: 700 },
      ], 'FULL TIME');
    } else if (screen === SCREEN_PLAY) {
      drawHint();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function possessionPct(state, team) {
    const total = state.possessionTime.blue + state.possessionTime.red;
    if (total < 1) return team === 'blue' ? 50 : 50;
    return Math.round((state.possessionTime[team] / total) * 100);
  }

  return { draw, resize };
}
