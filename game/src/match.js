// match.js — match state and rules: possession, passing with a numbered combo chain, shooting, tackling, fouls, restarts, goals, the clock, statistics and the league around the match.
import { PITCH, GOAL_HALF, HALF_SECONDS, TEAMS, DIFFICULTIES, clamp, dist, goalCenter, pitchPoint } from './config.js';
import { createPlayers, resetKickoffPositions } from './players.js';
import { createBall, kickBall, ballSpeed } from './ball.js';
import { makeCrowd, spawnConfetti } from './pitch.js';
import { makeRng, matchClockText } from './config.js';
import { createLeague, currentOpponent, recordPlayerResult, leagueFinished, FIXTURES } from './league.js';

export function createMatchState(seed) {
  const rng = makeRng(seed || 20261208);
  const state = {
    rng, time: 0, mode: 'menu', modeTimer: 0, paused: false, help: false,
    difficulty: 1, players: createPlayers(), ball: createBall(),
    activeId: 4, ownerId: null, lastTouch: 'red', passTargetId: null, shooting: false,
    score: { red: 0, blue: 0 }, half: 1, halfTime: 0,
    stats: {
      red: { shots: 0, passes: 0, fouls: 0, tackles: 0, saves: 0 },
      blue: { shots: 0, passes: 0, fouls: 0, tackles: 0, saves: 0 },
      possRed: 0, possBlue: 0,
    },
    combo: 0, charge: { active: false, v: 0 }, passGuide: null, passChain: [],
    banner: null, restart: null, crowd: makeCrowd(rng), crowdExcite: 0,
    confetti: [], sfx: [], shotMode: null, frozen: false, lastScorer: null,
    league: createLeague(), opponent: null, leagueRecorded: false,
  };
  state.opponent = currentOpponent(state.league);
  resetKickoffPositions(state, 'red');
  state.mode = 'menu';
  return state;
}

export function playerById(state, id) { return state.players.find((p) => p.id === id) || null; }
export function ownerOf(state) { return state.ownerId === null ? null : playerById(state, state.ownerId); }
export function otherTeam(team) { return team === 'red' ? 'blue' : 'red'; }
export function difficultyOf(state) { return DIFFICULTIES[state.difficulty]; }

// The blue side wears this matchday's league opponent identity (colours and name).
export function teamFull(state, team) {
  if (team === 'blue' && state.opponent) return state.opponent.full;
  return TEAMS[team].full;
}
export function teamName(state, team) {
  if (team === 'blue' && state.opponent) return state.opponent.name;
  return TEAMS[team].name;
}
export function teamColours(state, team) {
  if (team === 'blue' && state.opponent) return state.opponent;
  return TEAMS[team];
}

export function resetCombo(state) {
  state.combo = 0;
  state.passChain = [];
}

export function showBanner(state, text, sub, seconds) {
  state.banner = { text, sub: sub || '', t: seconds || 2 };
}

export function beginMatch(state, difficulty) {
  state.difficulty = difficulty;
  if (leagueFinished(state.league)) state.league = createLeague();
  state.opponent = currentOpponent(state.league);
  state.leagueRecorded = false;
  resetCombo(state);
  state.score = { red: 0, blue: 0 };
  state.half = 1;
  state.halfTime = 0;
  state.stats = {
    red: { shots: 0, passes: 0, fouls: 0, tackles: 0, saves: 0 },
    blue: { shots: 0, passes: 0, fouls: 0, tackles: 0, saves: 0 },
    possRed: 0, possBlue: 0,
  };
  for (const p of state.players) p.stamina = 1;
  resetKickoffPositions(state, 'red');
  state.mode = 'countdown';
  state.modeTimer = 3;
  showBanner(state, 'EMBER LEAGUE', `Matchday ${state.league.matchday + 1} of ${FIXTURES.length} — Ember vs ${teamFull(state, 'blue')}`, 2.6);
}

export function beginSecondHalf(state) {
  state.half = 2;
  state.halfTime = 0;
  resetKickoffPositions(state, 'blue');
  state.mode = 'countdown';
  state.modeTimer = 2;
  showBanner(state, 'SECOND HALF', `${teamFull(state, 'blue')} to kick off`, 2);
}

export function givePossession(state, player) {
  state.ownerId = player.id;
  state.lastTouch = player.team;
  state.shooting = false;
  player.facing = player.team === 'red' ? 0 : Math.PI;
  if (player.team === 'red') state.activeId = player.id;
}

export function doPass(state, passer, receiver) {
  if (!passer || !receiver || passer.id === receiver.id) return false;
  const leadX = receiver.x + receiver.vx * 0.25 + TEAMS[passer.team].attack * 26;
  const leadY = receiver.y + receiver.vy * 0.25;
  const d = dist(state.ball.x, state.ball.y, leadX, leadY);
  const speed = clamp(d * 2.0, 320, 640);
  const a = Math.atan2(leadY - state.ball.y, leadX - state.ball.x);
  state.ownerId = null;
  state.passTargetId = receiver.id;
  state.passFromTeam = passer.team;
  state.lastTouch = passer.team;
  passer.kickCd = 0.45;
  passer.facing = a;
  state.passGuide = { x1: state.ball.x, y1: state.ball.y, x2: leadX, y2: leadY, t: 1.15 };
  if (passer.team === 'red') {
    state.passChain.push({ x: state.ball.x, y: state.ball.y, n: state.combo + 1, t: 3.2 });
    if (state.passChain.length > 4) state.passChain.shift();
  }
  state.stats[passer.team].passes += 1;
  kickBall(state, Math.cos(a) * speed, Math.sin(a) * speed, 0);
  return true;
}

export function doShoot(state, shooter, power, aimOffset) {
  const goal = goalCenter(shooter.team);
  const targetY = goal.y + clamp(aimOffset || 0, -GOAL_HALF + 14, GOAL_HALF - 14);
  const comboBonus = shooter.team === 'red' && state.combo >= 3 ? 0.22 : 0;
  const speed = 540 + clamp(power, 0, 1) * 520 + comboBonus * 520;
  const a = Math.atan2(targetY - state.ball.y, goal.x - state.ball.x);
  state.ownerId = null;
  state.passTargetId = null;
  state.shooting = true;
  state.lastTouch = shooter.team;
  state.lastShooterId = shooter.id;
  shooter.kickCd = 0.5;
  shooter.facing = a;
  state.stats[shooter.team].shots += 1;
  if (comboBonus > 0) showBanner(state, 'COMBO SHOT!', 'Three passes built the power', 1.1);
  resetCombo(state);
  kickBall(state, Math.cos(a) * speed, Math.sin(a) * speed, 170 + clamp(power, 0, 1) * 230);
  return true;
}

export function doTackle(state, tackler) {
  const owner = ownerOf(state);
  if (!owner || owner.team === tackler.team) return 'none';
  if (dist(tackler.x, tackler.y, owner.x, owner.y) > 44) return 'far';
  tackler.kickCd = 0.75;
  const base = tackler.team === 'red' ? 0.56 : difficultyOf(state).tackle;
  const chance = base + tackler.stamina * 0.14 - (owner.moving ? 0.06 : 0);
  const roll = state.rng();
  if (roll < chance) {
    state.stats[tackler.team].tackles += 1;
    resetCombo(state);
    givePossession(state, tackler);
    state.sfx.push('kick');
    return 'won';
  }
  if (state.rng() < 0.36) {
    state.stats[tackler.team].fouls += 1;
    state.sfx.push('whistle');
    startFreekick(state, owner.team, state.ball.x, state.ball.y);
    return 'foul';
  }
  tackler.stumble = 0.6;
  return 'missed';
}

export function checkPickup(state) {
  if (state.mode !== 'play' || state.ownerId !== null) return;
  const b = state.ball;
  if (b.z > 16) return;
  let best = null;
  let bestD = 1e9;
  for (const p of state.players) {
    if (p.kickCd > 0.25 && p.id !== state.passTargetId) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    const radius = p.id === state.passTargetId ? 26 : p.role === 'GK' ? 24 : 19;
    if (d < radius && d < bestD) { best = p; bestD = d; }
  }
  if (!best) return;
  if (state.shooting && ballSpeed(state) > 380 && best.role !== 'GK') return;
  const wasPass = state.passTargetId !== null;
  if (wasPass && best.id === state.passTargetId) {
    if (best.team === 'red') {
      state.combo += 1;
      if (state.combo === 3) showBanner(state, '3-PASS COMBO', 'Shot power + — strike now!', 1.4);
    }
  } else if (wasPass) {
    resetCombo(state);
  }
  state.passTargetId = null;
  givePossession(state, best);
}

export function checkGoalkeeperSave(state) {
  if (!state.shooting) return;
  const b = state.ball;
  const defending = b.vx > 0 ? 'blue' : 'red';
  const gk = state.players.find((p) => p.team === defending && p.role === 'GK');
  if (!gk) return;
  const goal = goalCenter(defending === 'blue' ? 'red' : 'blue');
  if (Math.abs(b.x - goal.x) > 150) return;
  const reach = (defending === 'blue' ? difficultyOf(state).gkReach : 32) + (gk.dive > 0 ? 16 : 0);
  if (dist(gk.x, gk.y, b.x, b.y) < reach && b.z < 64) {
    gk.dive = 0.55;
    state.stats[defending].saves += 1;
    state.shooting = false;
    state.lastTouch = defending;
    b.vx = -b.vx * 0.42;
    b.vy = (state.rng() - 0.5) * 340;
    b.vz = 70;
    state.crowdExcite = Math.max(state.crowdExcite, 0.65);
    state.sfx.push('save');
    showBanner(state, 'SAVED!', `${teamFull(state, defending)} keeper keeps it out`, 1.2);
  }
}

export function checkGoalAndBounds(state) {
  if (state.mode !== 'play') return;
  const b = state.ball;
  const midY = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(b.y - midY) < GOAL_HALF - 3;
  if (b.x > PITCH.x + PITCH.w + 4 && inMouth) return scoreGoal(state, 'red');
  if (b.x < PITCH.x - 4 && inMouth) return scoreGoal(state, 'blue');
  if (b.y < PITCH.y - 8 || b.y > PITCH.y + PITCH.h + 8) {
    const team = otherTeam(state.lastTouch);
    const y = b.y < PITCH.y ? PITCH.y + 12 : PITCH.y + PITCH.h - 12;
    return startRestart(state, 'throw', team, clamp(b.x, PITCH.x + 30, PITCH.x + PITCH.w - 30), y);
  }
  if (b.x > PITCH.x + PITCH.w + 8) {
    if (state.lastTouch === 'red') return startRestart(state, 'goalkick', 'blue', PITCH.x + PITCH.w - 70, midY);
    return startRestart(state, 'corner', 'red', PITCH.x + PITCH.w - 16, b.y < midY ? PITCH.y + 16 : PITCH.y + PITCH.h - 16);
  }
  if (b.x < PITCH.x - 8) {
    if (state.lastTouch === 'blue') return startRestart(state, 'goalkick', 'red', PITCH.x + 70, midY);
    return startRestart(state, 'corner', 'blue', PITCH.x + 16, b.y < midY ? PITCH.y + 16 : PITCH.y + PITCH.h - 16);
  }
}

function scoreGoal(state, team) {
  state.score[team] += 1;
  state.mode = 'goal';
  state.modeTimer = 2.8;
  state.shooting = false;
  state.ownerId = null;
  resetCombo(state);
  state.crowdExcite = 1;
  spawnConfetti(state, team === 'red' ? 150 : 40);
  const scorer = playerById(state, state.lastShooterId);
  if (scorer && scorer.team === team) scorer.celebrate = 2.6;
  state.lastScorer = scorer && scorer.team === team ? scorer : null;
  showBanner(state, team === 'red' ? 'GOAL!' : `${teamName(state, 'blue')} GOAL`, `${teamFull(state, team)} score — ${state.score.red}–${state.score.blue}`, 2.6);
  state.sfx.push('whistle');
  state.sfx.push(team === 'red' ? 'cheer' : 'groan');
  if (team === 'red') state.sfx.push('horn');
}

export function startRestart(state, kind, team, x, y) {
  state.mode = 'restart';
  state.modeTimer = 1.35;
  state.restart = { kind, team, x, y };
  state.ball.x = x; state.ball.y = y; state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0;
  state.ball.trail.length = 0;
  state.shooting = false;
  state.passTargetId = null;
  resetCombo(state);
  const candidates = state.players.filter((p) => p.team === team && (kind === 'goalkick' ? p.role === 'GK' : p.role !== 'GK'));
  candidates.sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y));
  const taker = candidates[0];
  taker.x = x - TEAMS[team].attack * 16;
  taker.y = y;
  taker.facing = TEAMS[team].attack > 0 ? 0 : Math.PI;
  givePossession(state, taker);
  const labels = { throw: 'Throw-in', corner: 'Corner', goalkick: 'Goal kick' };
  showBanner(state, labels[kind] || 'Restart', `${teamFull(state, team)} ball`, 1.25);
  state.sfx.push('whistle');
}

export function startFreekick(state, team, x, y) {
  state.mode = 'restart';
  state.modeTimer = 1.7;
  state.restart = { kind: 'freekick', team, x, y };
  state.ball.x = clamp(x, PITCH.x + 24, PITCH.x + PITCH.w - 24);
  state.ball.y = clamp(y, PITCH.y + 24, PITCH.y + PITCH.h - 24);
  state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0;
  state.shooting = false;
  state.passTargetId = null;
  resetCombo(state);
  const taker = state.players.filter((p) => p.team === team && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y))[0];
  taker.x = state.ball.x - TEAMS[team].attack * 18;
  taker.y = state.ball.y;
  givePossession(state, taker);
  const wall = state.players.filter((p) => p.team === otherTeam(team) && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y)).slice(0, 2);
  wall.forEach((p, i) => {
    p.x = state.ball.x + TEAMS[team].attack * 62;
    p.y = state.ball.y + (i === 0 ? -14 : 14);
  });
  showBanner(state, 'FREE KICK', `Foul — ${teamFull(state, team)} ball, wall set`, 1.6);
}

export function advanceMatchClock(state, dt) {
  if (state.banner) {
    state.banner.t -= dt;
    if (state.banner.t <= 0) state.banner = null;
  }
  if (state.passGuide) {
    state.passGuide.t -= dt;
    if (state.passGuide.t <= 0) state.passGuide = null;
  }
  for (const point of state.passChain) point.t -= dt;
  state.passChain = state.passChain.filter((point) => point.t > 0);
  state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.35);
  for (const p of state.players) {
    p.kickCd = Math.max(0, p.kickCd - dt);
    p.dive = Math.max(0, p.dive - dt);
    p.celebrate = Math.max(0, p.celebrate - dt);
    p.stumble = Math.max(0, p.stumble - dt);
    const regen = p.moving ? 0.035 : 0.09;
    p.stamina = clamp(p.stamina + regen * dt, 0.12, 1);
  }
  if (state.mode === 'countdown' || state.mode === 'goal' || state.mode === 'restart') {
    state.modeTimer -= dt;
    if (state.modeTimer <= 0) {
      if (state.mode === 'goal') {
        resetKickoffPositions(state, state.lastTouch === 'red' ? 'blue' : 'red');
        state.mode = 'countdown';
        state.modeTimer = 1.2;
      } else {
        state.mode = 'play';
        state.restart = null;
        state.sfx.push('whistle');
      }
    }
    return;
  }
  if (state.mode !== 'play') return;
  state.halfTime += dt;
  const owner = ownerOf(state);
  if (owner) {
    if (owner.team === 'red') state.stats.possRed += dt;
    else state.stats.possBlue += dt;
  }
  if (state.halfTime >= HALF_SECONDS) {
    state.sfx.push('whistle');
    if (state.half === 1) {
      state.mode = 'halftime';
      showBanner(state, 'HALF TIME', `${state.score.red}–${state.score.blue} at the break`, 3);
    } else {
      state.mode = 'fulltime';
      state.crowdExcite = 0.8;
      spawnConfetti(state, 110);
      state.sfx.push(state.score.red >= state.score.blue ? 'cheer' : 'groan');
      if (!state.leagueRecorded) {
        state.leagueRecorded = true;
        recordPlayerResult(state.league, state.score.red, state.score.blue, state.rng);
      }
    }
  }
}

export function possessionPercent(state) {
  const total = state.stats.possRed + state.stats.possBlue;
  if (total <= 0) return 50;
  return Math.round((state.stats.possRed / total) * 100);
}

export function tacticNote(state) {
  const diff = state.score.red - state.score.blue;
  const minute = matchClockText(state);
  const opp = teamFull(state, 'blue');
  if (diff > 0) return `${opp} sit deep — work the pass combo`;
  if (diff < 0) return `${opp} push up — space in behind!`;
  return `Even at ${minute} — build through midfield`;
}

// Short tactic badges shown on the pitch: Ember press or build, the opponent's block by score.
export function tacticBadges(state) {
  const diff = state.score.red - state.score.blue;
  const owner = ownerOf(state);
  const red = state.combo >= 2 ? 'COMBO BUILD-UP' : owner && owner.team === 'blue' ? 'PRESS HIGH' : 'BUILD-UP';
  const blue = diff > 0 ? 'SIT DEEP' : diff < 0 ? 'PUSH UP' : 'MID BLOCK';
  return { red, blue };
}

export function kickoffPoint() { return pitchPoint(0.5, 0.5); }
