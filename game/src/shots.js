// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot (chase
// the ball, dribble at the goal, shoot in range, pass under pressure), so the frame is what a
// short game really looks like and the same seed always gives the same frame.

import { MATCH_SECONDS, PITCH, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 34;
const END_LIMIT_SECONDS = 600;

/** The autopilot's intent for the controlled player, from the world as it stands. */
export function autopilot(state) {
  const controlled = state.players[state.controlled];
  const ball = state.ball;
  const carrier = ball.possessor;
  const goalX = PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;
  if (carrier === controlled) {
    const dGoal = Math.hypot(goalX - controlled.x, goalY - controlled.y);
    if (dGoal < 300) return { mx: 0, my: 0, shoot: true, pass: false };
    // Dribble at the goal, steering away from the nearest defender.
    let ty = goalY + (controlled.y - goalY) * 0.3;
    let nearest = null;
    let nearestD = Infinity;
    for (const p of state.players) {
      if (p.team !== 'red') continue;
      const d = Math.hypot(p.x - controlled.x, p.y - controlled.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = p;
      }
    }
    // Pass only when a defender is right on top of the carrier; otherwise dribble past.
    if (nearest && nearestD < 30) return { mx: 1, my: 0, shoot: false, pass: true };
    if (nearest && nearestD < 90) ty += nearest.y < controlled.y ? 120 : -120;
    const dx = goalX - controlled.x;
    const dy = ty - controlled.y;
    const len = Math.hypot(dx, dy) || 1;
    return { mx: dx / len, my: dy / len, shoot: false, pass: false };
  }
  // Chase the ball.
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const len = Math.hypot(dx, dy) || 1;
  return { mx: dx / len, my: dy / len, shoot: false, pass: false };
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and return
 * the screen to draw over it and the best-result line to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, autopilot(world.state));
    // The title is the pre-match screen: the staged play is only a backdrop, so the clock
    // and the score go back to zero before the frame is painted.
    world.state.clock = 0;
    world.state.score.blue = 0;
    world.state.score.red = 0;
    return { screen: SCREEN_TITLE, best: '' };
  }
  if (name === 'goal') {
    // Play until the first goal, then freeze on the celebration.
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(world.state));
      if (events & EVENT_GOAL) break;
    }
    const state = world.state;
    const best = state.goalTeam === 'blue'
      ? `Azure FC ${state.score.blue} – ${state.score.red} Crimson Rovers`
      : '';
    return { screen: state.phase === 'goal' ? SCREEN_GOAL : SCREEN_PLAY, best };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world.state));
    if (events & EVENT_OVER) break;
  }
  const state = world.state;
  const over = state.clock >= MATCH_SECONDS;
  const best = over
    ? `Azure FC ${state.score.blue} – ${state.score.red} Crimson Rovers`
    : '';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best };
}
