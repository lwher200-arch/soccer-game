// league.js — the four-team mini league around each match: fixtures, a live table, simulated results for the game Ember are not playing, and the champion.
export const LEAGUE_TEAMS = [
  { key: 'ember', name: 'EMBER', full: 'Ember FC', shirt: '#d92632', dark: '#8f1420', trim: '#ffd9d9', strength: 0.62 },
  { key: 'harbour', name: 'HARBOUR', full: 'Harbour Rovers', shirt: '#2456d6', dark: '#122f7d', trim: '#d7e4ff', strength: 0.58 },
  { key: 'verdant', name: 'VERDANT', full: 'Verdant Athletic', shirt: '#1f9d55', dark: '#0d5c2e', trim: '#dcffe9', strength: 0.52 },
  { key: 'crimson', name: 'CRIMSON', full: 'Crimson City', shirt: '#8e24aa', dark: '#4a1160', trim: '#f3d9ff', strength: 0.66 },
];

// Each matchday: Ember's opponent, and the other fixture simulated at full time.
export const FIXTURES = [
  { opponent: 'harbour', other: ['verdant', 'crimson'] },
  { opponent: 'verdant', other: ['harbour', 'crimson'] },
  { opponent: 'crimson', other: ['harbour', 'verdant'] },
];

export function leagueTeam(key) {
  return LEAGUE_TEAMS.find((t) => t.key === key) || LEAGUE_TEAMS[1];
}

export function createLeague() {
  const table = {};
  for (const t of LEAGUE_TEAMS) table[t.key] = { key: t.key, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  return { matchday: 0, table, results: [], champion: null, lastOther: null };
}

export function currentOpponent(league) {
  if (!league || league.matchday >= FIXTURES.length) return leagueTeam('harbour');
  return leagueTeam(FIXTURES[league.matchday].opponent);
}

export function leagueFinished(league) {
  return league.matchday >= FIXTURES.length;
}

function applyResult(table, homeKey, awayKey, homeGoals, awayGoals) {
  const home = table[homeKey];
  const away = table[awayKey];
  home.p += 1; away.p += 1;
  home.gf += homeGoals; home.ga += awayGoals;
  away.gf += awayGoals; away.ga += homeGoals;
  if (homeGoals > awayGoals) { home.w += 1; home.pts += 3; away.l += 1; }
  else if (homeGoals < awayGoals) { away.w += 1; away.pts += 3; home.l += 1; }
  else { home.d += 1; away.d += 1; home.pts += 1; away.pts += 1; }
}

function simulatedGoals(team, rng) {
  const roll = rng();
  const expected = 0.6 + team.strength * 2.2;
  if (roll < 0.22) return 0;
  if (roll < 0.52) return 1;
  if (roll < 0.52 + expected * 0.16) return 2;
  if (roll < 0.52 + expected * 0.16 + 0.12) return 3;
  return 4;
}

// Records Ember's result, simulates the other matchday fixture, and advances the league.
export function recordPlayerResult(league, emberGoals, opponentGoals, rng) {
  if (leagueFinished(league)) return null;
  const fixture = FIXTURES[league.matchday];
  applyResult(league.table, 'ember', fixture.opponent, emberGoals, opponentGoals);
  const [homeKey, awayKey] = fixture.other;
  const homeGoals = simulatedGoals(leagueTeam(homeKey), rng);
  const awayGoals = simulatedGoals(leagueTeam(awayKey), rng);
  applyResult(league.table, homeKey, awayKey, homeGoals, awayGoals);
  league.lastOther = { home: homeKey, away: awayKey, homeGoals, awayGoals };
  league.results.push({ matchday: league.matchday + 1, opponent: fixture.opponent, emberGoals, opponentGoals });
  league.matchday += 1;
  if (leagueFinished(league)) league.champion = sortedTable(league)[0].key;
  return league.lastOther;
}

export function sortedTable(league) {
  return Object.values(league.table).sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return leagueTeam(a.key).name.localeCompare(leagueTeam(b.key).name);
  });
}

export function emberPosition(league) {
  return sortedTable(league).findIndex((row) => row.key === 'ember') + 1;
}

export function leagueLine(league) {
  if (leagueFinished(league)) {
    const champ = leagueTeam(league.champion || 'ember');
    return champ.key === 'ember'
      ? 'League complete — Ember FC are champions!'
      : `League complete — ${champ.full} take the title. Ember finish ${emberPosition(league)}${ordinalSuffix(emberPosition(league))}.`;
  }
  const opp = currentOpponent(league);
  return `League · Matchday ${league.matchday + 1} of ${FIXTURES.length} — Ember vs ${opp.full}`;
}

export function nextMatchLabel(league) {
  if (leagueFinished(league)) return 'New season';
  return `Matchday ${league.matchday + 1}: vs ${currentOpponent(league).name}`;
}

function ordinalSuffix(n) {
  if (n === 1) return 'st';
  if (n === 2) return 'nd';
  if (n === 3) return 'rd';
  return 'th';
}
