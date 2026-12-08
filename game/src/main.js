// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, goal celebration, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
// ?debug=1 exposes window.__soccer.skip(seconds), a test hook that fast-forwards the world.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_SAVE, EVENT_TACKLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const debug = params.get('debug') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.click();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Kick-off. Azure FC against Crimson Rovers, ninety seconds.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(3);
    const line = `Azure FC ${world.state.score.blue} – ${world.state.score.red} Crimson Rovers`;
    const prevBlue = best ? Number.parseInt(best.match(/Azure FC (\d+)/)?.[1] ?? '0', 10) : -1;
    if (world.state.score.blue > prevBlue) {
      best = line;
      saveBest(best);
    }
    announce(`Full time. ${line}.`);
  }

  // One-shot presses are queued here and spent by the next world step: handleActions takes
  // confirm/pause for the screens, step() takes shoot/pass for the controlled player.
  let queued = 0;

  function handleActions() {
    queued |= input.takeActions();
    const click = input.takeClick();
    if (queued & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      queued = 0;
      startGame();
      return;
    }
    if (queued & ACTION_PAUSE) {
      queued &= ~ACTION_PAUSE;
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (click && screen === SCREEN_PLAY) {
      // A click shoots toward the clicked point when the controlled player has the ball.
      const rect = canvas.getBoundingClientRect();
      const scaleX = 1280 / rect.width;
      const scaleY = 720 / rect.height;
      const state = world.state;
      const controlled = state.players[state.controlled];
      if (state.ball.possessor === controlled) {
        const tx = click.x * scaleX;
        const ty = click.y * scaleY;
        const dx = tx - controlled.x;
        const dy = ty - controlled.y;
        const len = Math.hypot(dx, dy) || 1;
        state.ball.vx = (dx / len) * 660;
        state.ball.vy = (dy / len) * 660;
        state.ball.x = controlled.x + (dx / len) * 24;
        state.ball.y = controlled.y + (dy / len) * 24;
        state.ball.possessor = null;
        state.ball.noPickup = controlled;
        state.ball.noPickupT = 0.35;
        state.shots.blue += 1;
        audio.kick();
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const dir = input.direction();
    const intent = {
      mx: dir.mx,
      my: dir.my,
      shoot: Boolean(queued & ACTION_SHOOT),
      pass: Boolean(queued & ACTION_PASS),
    };
    queued &= ~(ACTION_SHOOT | ACTION_PASS);
    const events = world.step(STEP, intent);
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_SAVE) audio.bounce();
    if (events & EVENT_TACKLE) audio.bounce();
    if (events & EVENT_GOAL) {
      screen = SCREEN_GOAL;
      audio.cheer();
      audio.whistle(1);
      const team = world.state.goalTeam === 'blue' ? 'Azure FC' : 'Crimson Rovers';
      announce(`Goal for ${team}. ${world.state.score.blue} – ${world.state.score.red}.`);
    } else if (screen === SCREEN_GOAL && world.state.phase === 'play') {
      screen = SCREEN_PLAY;
      announce('Kick-off.');
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
      while (accumulator >= STEP && (screen === SCREEN_PLAY || screen === SCREEN_GOAL)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now);
  }

  // Leaving the tab pauses a running game rather than letting the match run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A test hook, only when ?debug=1: fast-forward the world, report the match state, and
  // ask the screenshot autopilot what it would do — so a CDP playtest can drive the game
  // through the real keyboard path with autopilot-quality decisions.
  window.__soccer = {
    get state() {
      return world.state;
    },
    get screen() {
      return screen;
    },
    autopilot() {
      if (!debug) return null;
      return autopilot(world.state);
    },
    skip(seconds) {
      if (!debug) return 'debug off';
      const steps = Math.round(seconds / STEP);
      let events = 0;
      for (let i = 0; i < steps; i += 1) {
        events |= world.step(STEP, null);
        if (events & EVENT_OVER) break;
      }
      if (world.state.clock >= 90) endGame();
      return `${world.state.score.blue}-${world.state.score.red} @ ${Math.floor(world.state.clock)}' ${screen}`;
    },
  };

  announce('Golden Boot Derby. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
