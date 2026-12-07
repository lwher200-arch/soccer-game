// config.js — pitch geometry, team colours, difficulty tuning and small math helpers shared by every module.
export const W = 1280;
export const H = 800;
export const PITCH = { x: 70, y: 108, w: 1140, h: 584 };
export const GOAL_HALF = 78;
export const GOAL_DEPTH = 26;
export const HALF_SECONDS = 60;
export const TEAMS = {
  red: { key: 'red', name: 'EMBER', full: 'Ember FC', shirt: '#d92632', dark: '#8f1420', trim: '#ffd9d9', attack: 1 },
  blue: { key: 'blue', name: 'HARBOUR', full: 'Harbour Rovers', shirt: '#2456d6', dark: '#122f7d', trim: '#d7e4ff', attack: -1 },
};
export const DIFFICULTIES = [
  { label: 'Friendly', aiSpeed: 0.86, reaction: 0.45, shotAim: 46, tackle: 0.34, gkReach: 24 },
  { label: 'League', aiSpeed: 1.0, reaction: 0.28, shotAim: 30, tackle: 0.46, gkReach: 30 },
  { label: 'Cup Final', aiSpeed: 1.12, reaction: 0.16, shotAim: 16, tackle: 0.58, gkReach: 36 },
];
export const FORMATION = [
  { role: 'GK', num: 1, u: 0.04, v: 0.5 },
  { role: 'DF', num: 4, u: 0.24, v: 0.5 },
  { role: 'MF', num: 8, u: 0.44, v: 0.34 },
  { role: 'MF', num: 11, u: 0.44, v: 0.68 },
  { role: 'FW', num: 9, u: 0.64, v: 0.5 },
];
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { const dx = bx - ax; const dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }
export function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function pitchPoint(u, v) { return { x: PITCH.x + u * PITCH.w, y: PITCH.y + v * PITCH.h }; }
export function goalCenter(teamKey) {
  const midY = PITCH.y + PITCH.h / 2;
  return teamKey === 'red' ? { x: PITCH.x + PITCH.w, y: midY } : { x: PITCH.x, y: midY };
}
export function matchClockText(state) {
  const minute = Math.floor((state.half === 1 ? 0 : 45) + (state.halfTime / HALF_SECONDS) * 45);
  return `${clamp(minute, 0, 90)}'`;
}
