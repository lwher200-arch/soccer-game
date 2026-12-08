// hud.js — scoreboard and clock, tactic badges, stamina and shot-charge bars, pass-combo pips, banners, and the menu, half-time, full-time (with the league table) and help panels.
import { W, H, TEAMS, DIFFICULTIES, matchClockText, clamp } from './config.js';
import { possessionPercent, tacticNote, tacticBadges, teamName, teamColours } from './match.js';
import { sortedTable, leagueTeam, leagueLine, nextMatchLabel, leagueFinished } from './league.js';

export const MENU_BUTTONS = [
  { x: 300, y: 486, w: 200, h: 54, diff: 0, label: 'Friendly' },
  { x: 540, y: 486, w: 200, h: 54, diff: 1, label: 'League' },
  { x: 780, y: 486, w: 200, h: 54, diff: 2, label: 'Cup Final' },
];
export const CONTINUE_BUTTON = { x: 520, y: 560, w: 240, h: 54, label: 'Second half' };
export const AGAIN_BUTTON = { x: 480, y: 586, w: 320, h: 54, label: 'Play again' };

export function drawScoreboard(ctx, state) {
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, W, 54);
  ctx.textBaseline = 'middle';
  chip(ctx, 26, 11, TEAMS.red.shirt, 'EMBER');
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.red} – ${state.score.blue}`, 330, 28);
  chip(ctx, 400, 11, teamColours(state, 'blue').shirt, teamName(state, 'blue'));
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

// Tactic pills in the pitch corners: Ember's approach on the left, the opponent's block on the right.
export function drawTacticBadges(ctx, state) {
  if (!['play', 'goal', 'restart', 'countdown'].includes(state.mode)) return;
  const badges = tacticBadges(state);
  tacticPill(ctx, 84, 118, TEAMS.red.shirt, `EMBER · ${badges.red}`, 'left');
  tacticPill(ctx, W - 84, 118, teamColours(state, 'blue').shirt, `${teamName(state, 'blue')} · ${badges.blue}`, 'right');
}

function tacticPill(ctx, x, y, colour, label, align) {
  ctx.save();
  ctx.font = 'bold 16px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 28;
  const left = align === 'left' ? x : x - w;
  ctx.fillStyle = 'rgba(7,17,34,0.85)';
  roundRect(ctx, left, y, w, 30, 15);
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2.5;
  roundRect(ctx, left, y, w, 30, 15);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, left + w / 2, y + 16);
  ctx.restore();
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
  ctx.fillText('You are Ember FC (red). Build attacks with passes,', W / 2, 292);
  ctx.fillText('charge your shots, mind your stamina, win the league.', W / 2, 320);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · J pass or tackle · Hold K to shoot', W / 2, 358);
  ctx.fillText('L sprint · Space switch player · Click to pass · P pause · M mute', W / 2, 384);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(leagueLine(state.league), W / 2, 420);
  ctx.fillStyle = '#b8c7e0';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(standingsLine(state), W / 2, 444);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Pick a difficulty, or press Enter', W / 2, 468);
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
  ctx.fillText(`EMBER ${state.score.red} – ${state.score.blue} ${teamName(state, 'blue')}`, W / 2, 296);
  drawStatsTable(ctx, state, 350);
  drawButton(ctx, CONTINUE_BUTTON, true);
}

export function drawFulltime(ctx, state) {
  panel(ctx, 270, 140, 740, 530);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const league = state.league;
  const finished = leagueFinished(league);
  const emberChampion = finished && league.champion === 'ember';
  const headline = emberChampion
    ? 'EMBER ARE CHAMPIONS!'
    : finished
      ? `${leagueTeam(league.champion).name} WIN THE LEAGUE`
      : state.score.red > state.score.blue ? 'EMBER WIN!' : state.score.red < state.score.blue ? `${teamName(state, 'blue')} WIN` : 'DRAW';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText(headline, W / 2, 202);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.fillText(`EMBER ${state.score.red} – ${state.score.blue} ${teamName(state, 'blue')}`, W / 2, 262);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#d7e4ff';
  ctx.fillText(`FULL TIME · Matchday ${Math.min(league.matchday, 3)} of 3`, W / 2, 300);
  drawStatsTable(ctx, state, 344, 470, 28);
  drawLeagueTable(ctx, state, 700, 344);
  drawButton(ctx, { ...AGAIN_BUTTON, label: nextMatchLabel(league) }, true);
}

function standingsLine(state) {
  const rows = sortedTable(state.league);
  return `Table: ${rows.map((row, i) => `${i + 1} ${leagueTeam(row.key).name} ${row.pts}`).join(' · ')}`;
}

function drawLeagueTable(ctx, state, x, top) {
  const league = state.league;
  const rows = sortedTable(league);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('LEAGUE TABLE', x, top);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#b8c7e0';
  ctx.fillText('P', x + 172, top + 26);
  ctx.fillText('GD', x + 204, top + 26);
  ctx.fillText('PTS', x + 246, top + 26);
  rows.forEach((row, i) => {
    const y = top + 56 + i * 34;
    const team = leagueTeam(row.key);
    if (row.key === 'ember') {
      ctx.fillStyle = 'rgba(217,38,50,0.35)';
      roundRect(ctx, x - 8, y - 15, 292, 30, 8);
      ctx.fill();
    }
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(x + 8, y, 8, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${team.name}${league.champion === row.key ? ' ★' : ''}`, x + 24, y);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(String(row.p), x + 172, y);
    const gd = row.gf - row.ga;
    ctx.fillText(gd > 0 ? `+${gd}` : String(gd), x + 204, y);
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(String(row.pts), x + 246, y);
  });
  if (league.lastOther) {
    const o = league.lastOther;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#b8c7e0';
    ctx.fillText(`Elsewhere: ${leagueTeam(o.home).name} ${o.homeGoals}–${o.awayGoals} ${leagueTeam(o.away).name}`, x, top + 206);
  }
  ctx.restore();
}

function drawStatsTable(ctx, state, top, cx = W / 2, rowH = 30) {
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
  ctx.fillText('EMBER', cx - 110, top);
  ctx.fillStyle = '#91a7ff';
  ctx.textAlign = 'left';
  ctx.fillText(teamName(state, 'blue'), cx + 110, top);
  rows.forEach((row, i) => {
    const y = top + 32 + i * rowH;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(row[1]), cx - 110, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d7e4ff';
    ctx.fillText(row[0], cx, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(String(row[2]), cx + 110, y);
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
    'Win the 4-team league over 3 matchdays — the table updates at full time.',
    'Press H to close, P to pause, M to mute.',
  ];
  ctx.fillStyle = '#ffffff';
  ctx.font = '19px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, 340, 268 + i * 32));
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
