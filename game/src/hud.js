// hud.js — scoreboard and clock, stamina and shot-charge bars, pass-combo pips, banners, and the menu, half-time, full-time and help panels.
import { W, H, TEAMS, DIFFICULTIES, matchClockText, clamp } from './config.js';
import { possessionPercent, tacticNote } from './match.js';

export const MENU_BUTTONS = [
  { x: 300, y: 486, w: 200, h: 54, diff: 0, label: 'Friendly' },
  { x: 540, y: 486, w: 200, h: 54, diff: 1, label: 'League' },
  { x: 780, y: 486, w: 200, h: 54, diff: 2, label: 'Cup Final' },
];
export const CONTINUE_BUTTON = { x: 520, y: 560, w: 240, h: 54, label: 'Second half' };
export const AGAIN_BUTTON = { x: 520, y: 586, w: 240, h: 54, label: 'Play again' };

export function drawScoreboard(ctx, state) {
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, W, 54);
  ctx.textBaseline = 'middle';
  chip(ctx, 26, 11, TEAMS.red.shirt, 'EMBER');
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.red} – ${state.score.blue}`, 330, 28);
  chip(ctx, 400, 11, TEAMS.blue.shirt, 'HARBOUR');
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(matchClockText(state), 620, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.half === 1 ? '1ST HALF' : '2ND HALF', 680, 28);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#b8c7e0';
  ctx.fillText(DIFFICULTIES[state.difficulty].label, 800, 28);
  ctx.textAlign = 'right';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(tacticNote(state), W - 22, 28);
}

function chip(ctx, x, y, colour, label) {
  ctx.fillStyle = colour;
  roundRect(ctx, x, y, 128, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + 64, y + 17);
}

export function drawBottomBar(ctx, state) {
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 750, W, 50);
  const active = state.players.find((p) => p.id === state.activeId);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('STAMINA', 24, 776);
  bar(ctx, 122, 766, 190, 16, active ? active.stamina : 1, '#69db7c');
  ctx.fillText('SHOT', 336, 776);
  bar(ctx, 392, 766, 170, 16, state.charge.active ? state.charge.v : 0, '#ffd43b');
  ctx.fillText('PASS COMBO', 580, 776);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = state.combo > i ? '#ffe066' : '#3a4a63';
    ctx.beginPath();
    ctx.arc(704 + i * 25, 775, 9, 0, 6.283);
    ctx.fill();
  }
  if (state.combo >= 3) {
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('POWER +', 782, 776);
  }
  ctx.fillStyle = '#b8c7e0';
  ctx.font = '16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD · J pass/tackle · K shoot · L sprint', W - 20, 776);
}

function bar(ctx, x, y, w, h, value, colour) {
  ctx.fillStyle = '#26344d';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, x, y, w * clamp(value, 0, 1), h, 5);
  ctx.fill();
}

export function drawBanner(ctx, state) {
  if (!state.banner) return;
  const a = clamp(state.banner.t, 0, 1);
  ctx.save();
  ctx.globalAlpha = 0.92 * a;
  ctx.fillStyle = 'rgba(7,17,34,0.82)';
  ctx.fillRect(0, 300, W, 118);
  ctx.globalAlpha = a;
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 62px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.banner.text, W / 2, 344);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillText(state.banner.sub, W / 2, 392);
  ctx.restore();
}

export function drawCountdown(ctx, state) {
  if (state.mode !== 'countdown') return;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 12;
  ctx.fillText(String(Math.ceil(state.modeTimer)), W / 2, 250);
  ctx.shadowBlur = 0;
}

export function drawMenu(ctx, state) {
  panel(ctx, 250, 150, 780, 430);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('EMBER LEAGUE', W / 2, 212);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.fillText('Five-a-Side Nights', W / 2, 252);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d7e4ff';
  ctx.fillText('You are Ember FC (red). Build attacks with passes,', W / 2, 300);
  ctx.fillText('charge your shots, mind your stamina, beat Harbour Rovers.', W / 2, 330);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · J pass or tackle · Hold K to shoot', W / 2, 376);
  ctx.fillText('L sprint · Space switch player · Click to pass · P pause · M mute', W / 2, 404);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('Pick a difficulty, or press Enter for League', W / 2, 452);
  for (const b of MENU_BUTTONS) drawButton(ctx, b, b.diff === state.difficulty);
}

export function drawHalftime(ctx, state) {
  panel(ctx, 330, 180, 620, 440);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText('HALF TIME', W / 2, 238);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`EMBER ${state.score.red} – ${state.score.blue} HARBOUR`, W / 2, 296);
  drawStatsTable(ctx, state, 350);
  drawButton(ctx, CONTINUE_BUTTON, true);
}

export function drawFulltime(ctx, state) {
  panel(ctx, 300, 150, 680, 500);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const headline = state.score.red > state.score.blue ? 'EMBER WIN!' : state.score.red < state.score.blue ? 'HARBOUR WIN' : 'DRAW';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(headline, W / 2, 214);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`EMBER ${state.score.red} – ${state.score.blue} HARBOUR`, W / 2, 276);
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('FULL TIME', W / 2, 318);
  drawStatsTable(ctx, state, 356);
  drawButton(ctx, AGAIN_BUTTON, true);
}

function drawStatsTable(ctx, state, top) {
  const rows = [
    ['Shots', state.stats.red.shots, state.stats.blue.shots],
    ['Passes', state.stats.red.passes, state.stats.blue.passes],
    ['Possession', `${possessionPercent(state)}%`, `${100 - possessionPercent(state)}%`],
    ['Tackles', state.stats.red.tackles, state.stats.blue.tackles],
    ['Fouls', state.stats.red.fouls, state.stats.blue.fouls],
    ['Saves', state.stats.red.saves, state.stats.blue.saves],
  ];
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = '#ff8787';
  ctx.textAlign = 'right';
  ctx.fillText('EMBER', W / 2 - 130, top);
  ctx.fillStyle = '#91a7ff';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOUR', W / 2 + 130, top);
  rows.forEach((row, i) => {
    const y = top + 32 + i * 30;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(row[1]), W / 2 - 130, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d7e4ff';
    ctx.fillText(row[0], W / 2, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(String(row[2]), W / 2 + 130, y);
  });
}

export function drawHelp(ctx, state) {
  if (!state.help) return;
  panel(ctx, 290, 170, 700, 420);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', 340, 222);
  const lines = [
    'Move the ringed Ember player with WASD or arrow keys.',
    'The nearest teammate takes over as the ball moves; Space switches.',
    'J passes to the best teammate — aim with movement keys or click.',
    'Three passes in a row charge a combo shot bonus.',
    'Hold K to charge a shot, release to strike. Aim up or down.',
    'L sprints but drains stamina. Stamina returns as you ease off.',
    'Without the ball, J tackles. Mistimed tackles can concede a free kick.',
    'Two 60-second halves. Out of bounds gives throw-ins, corners and goal kicks.',
    'Press H to close, P to pause, M to mute.',
  ];
  ctx.fillStyle = '#ffffff';
  ctx.font = '19px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, 340, 272 + i * 34));
}

export function drawPaused(ctx, state) {
  if (!state.paused) return;
  ctx.fillStyle = 'rgba(5,10,22,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', W / 2, 380);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Press P to resume', W / 2, 430);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(7,17,34,0.9)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,224,102,0.7)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
}

function drawButton(ctx, b, active) {
  ctx.fillStyle = active ? '#d92632' : '#26344d';
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffe066';
  ctx.lineWidth = 2;
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

export function pointInRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
