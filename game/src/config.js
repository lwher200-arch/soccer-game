// Every tuning number and colour in one place. The pitch is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle: the HUD sits above it, the crowd bands above and below it. */
export const PITCH = { x: 60, y: 92, width: 1160, height: 536 };
export const GOAL = { half: 62, depth: 26, post: 5 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts 90 match-minutes; one real second is one match-minute. */
export const MATCH_SECONDS = 90;
/** How long a goal celebration freezes play before the next kick-off, in seconds. */
export const GOAL_FREEZE = 2.6;

export const PLAYER = {
  radius: 13,
  /** Top speed of an outfield player; the controlled player dribbles a touch slower. */
  speed: 305,
  dribbleSpeed: 282,
  keeperSpeed: 330,
  /** How fast a player gets up to speed (per second). */
  accel: 2400,
  /** A tackler must stay this close, this long, to win the ball. */
  tackleRange: 25,
  tackleTime: 0.38,
  /** After winning or losing the ball, a player cannot be tackled (or tackle) for this long. */
  shield: 0.6,
  /** A loose ball slower than this can be picked up. */
  pickupSpeed: 430,
  pickupRange: 21,
};

export const BALL = {
  radius: 9,
  friction: 0.85,
  shootSpeed: 660,
  passSpeed: 470,
  /** A shot from inside this range of the goal is on target often enough to beat the keeper. */
  shootRange: 300,
};

export const AI = {
  /** Seconds between an AI carrier's decisions to shoot or pass. */
  think: 0.25,
  /** An AI carrier shoots when inside this range and roughly facing the goal. */
  shootRange: 265,
  /** An AI carrier passes when a defender is inside this range. */
  passPressure: 34,
};

/** Team colours and names. Blue (Azure) is the player's team and attacks right. */
export const TEAMS = {
  blue: { name: 'Azure FC', short: 'AZU', shirt: '#2f7fe0', trim: '#bfe0ff', keeper: '#f2c94c' },
  red: { name: 'Crimson Rovers', short: 'CRI', shirt: '#e0483e', trim: '#ffd2cd', keeper: '#37c978' },
};

export const PALETTE = {
  backdrop: '#0b1f14',
  crowd: '#12291b',
  stripeA: '#2e9e4f',
  stripeB: '#2a9148',
  line: '#f4f8f2',
  net: '#dfe9dc',
  panel: 'rgba(8, 18, 12, 0.86)',
  panelEdge: '#3d6b4c',
  text: '#f2f6ef',
  muted: '#b9cdbd',
  gold: '#f2c94c',
  marker: '#ffd94d',
  shadow: 'rgba(0, 0, 0, 0.30)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'golden-boot-derby.best';
