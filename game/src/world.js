// The match rules and state, with no drawing and no browser in it: ten players, the ball,
// possession, tackling, shooting, passing, goalkeeping, the clock and kick-offs. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react (sound, banner)
// without the world knowing about screens or sound. Nothing here allocates after createWorld
// returns, and every decision comes from the seeded random, so a seed replays identically.

import { AI, BALL, GOAL, MATCH_SECONDS, GOAL_FREEZE, PITCH, PLAYER } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;
export const EVENT_TACKLE = 16;

const CX = PITCH.x + PITCH.width / 2;
const CY = PITCH.y + PITCH.height / 2;
const MOUTH_TOP = CY - GOAL.half;
const MOUTH_BOTTOM = CY + GOAL.half;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Formation spots for a team attacking `dir` (+1 right, -1 left). */
function formation(dir) {
  const f = (fx, fy) => ({ x: CX + dir * fx, y: CY + fy });
  return [
    { role: 'gk', num: 1, ...f(-548, 0) },
    { role: 'df', num: 2, ...f(-340, 0) },
    { role: 'mf', num: 3, ...f(-140, -130) },
    { role: 'mf', num: 4, ...f(-140, 130) },
    { role: 'fw', num: 9, ...f(80, 0) },
  ];
}

export function createWorld(random) {
  const players = [];
  for (const spot of formation(1)) players.push(makePlayer('blue', spot));
  for (const spot of formation(-1)) players.push(makePlayer('red', spot));

  const ball = { x: CX, y: CY, vx: 0, vy: 0, possessor: null, noPickup: null, noPickupT: 0 };
  const state = {
    players,
    ball,
    score: { blue: 0, red: 0 },
    clock: 0,
    phase: 'play',
    goalTimer: 0,
    goalTeam: null,
    shots: { blue: 0, red: 0 },
    possessionTime: { blue: 0, red: 0 },
    controlled: 4,
    kickoffTeam: 'blue',
  };

  function makePlayer(team, spot) {
    return {
      team, role: spot.role, num: spot.num,
      x: spot.x, y: spot.y, vx: 0, vy: 0,
      home: { x: spot.x, y: spot.y },
      face: { x: team === 'blue' ? 1 : -1, y: 0 },
      shield: 0, tackleTimer: 0, thinkTimer: random() * AI.think,
    };
  }

  function reset() {
    const blue = formation(1);
    const red = formation(-1);
    for (let i = 0; i < 5; i += 1) {
      Object.assign(players[i], { x: blue[i].x, y: blue[i].y, vx: 0, vy: 0, shield: 0, tackleTimer: 0 });
      Object.assign(players[5 + i], { x: red[i].x, y: red[i].y, vx: 0, vy: 0, shield: 0, tackleTimer: 0 });
    }
    ball.x = CX;
    ball.y = CY;
    ball.vx = 0;
    ball.vy = 0;
    ball.possessor = null;
    ball.noPickup = null;
    ball.noPickupT = 0;
    state.score.blue = 0;
    state.score.red = 0;
    state.clock = 0;
    state.phase = 'play';
    state.goalTimer = 0;
    state.goalTeam = null;
    state.shots.blue = 0;
    state.shots.red = 0;
    state.possessionTime.blue = 0;
    state.possessionTime.red = 0;
    state.kickoffTeam = 'blue';
    kickoff('blue');
  }

  function kickoff(team) {
    const spots = team === 'blue' ? formation(1) : formation(-1);
    const others = team === 'blue' ? formation(-1) : formation(1);
    for (let i = 0; i < 5; i += 1) {
      const p = players[team === 'blue' ? i : 5 + i];
      const q = players[team === 'blue' ? 5 + i : i];
      p.x = spots[i].x;
      p.y = spots[i].y;
      p.vx = 0;
      p.vy = 0;
      q.x = others[i].x;
      q.y = others[i].y;
      q.vx = 0;
      q.vy = 0;
    }
    ball.x = CX;
    ball.y = CY;
    ball.vx = 0;
    ball.vy = 0;
    ball.noPickup = null;
    ball.noPickupT = 0;
    ball.possessor = players[team === 'blue' ? 4 : 9];
    state.kickoffTeam = team;
  }

  /** Goalmouth the team attacks: blue attacks right (x high), red attacks left. */
  function attackGoalX(team) {
    return team === 'blue' ? PITCH.x + PITCH.width : PITCH.x;
  }

  function goalY(team, fromY) {
    // Aim at the far post from where the shooter stands.
    return CY + (fromY < CY ? GOAL.half - 16 : -(GOAL.half - 16));
  }

  function shoot(player) {
    const team = player.team;
    const gx = attackGoalX(team);
    const gy = goalY(team, player.y) + (random() - 0.5) * 22;
    const d = Math.max(1, dist(player.x, player.y, gx, gy));
    ball.vx = ((gx - player.x) / d) * BALL.shootSpeed;
    ball.vy = ((gy - player.y) / d) * BALL.shootSpeed;
    ball.x = player.x + ((gx - player.x) / d) * (PLAYER.radius + BALL.radius + 2);
    ball.y = player.y + ((gy - player.y) / d) * (PLAYER.radius + BALL.radius + 2);
    ball.possessor = null;
    ball.noPickup = player;
    ball.noPickupT = 0.35;
    state.shots[team] += 1;
    return EVENT_KICK;
  }

  function pass(player) {
    const dir = player.team === 'blue' ? 1 : -1;
    let best = null;
    let bestScore = Infinity;
    for (const mate of players) {
      if (mate.team !== player.team || mate === player || mate.role === 'gk') continue;
      const d = dist(player.x, player.y, mate.x, mate.y);
      const forward = (mate.x - player.x) * dir;
      const score = d - forward * 0.6;
      if (score < bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return 0;
    const tx = best.x + best.vx * 0.25;
    const ty = best.y + best.vy * 0.25;
    const d = Math.max(1, dist(player.x, player.y, tx, ty));
    ball.vx = ((tx - player.x) / d) * BALL.passSpeed;
    ball.vy = ((ty - player.y) / d) * BALL.passSpeed;
    ball.x = player.x + ((tx - player.x) / d) * (PLAYER.radius + BALL.radius + 2);
    ball.y = player.y + ((ty - player.y) / d) * (PLAYER.radius + BALL.radius + 2);
    ball.possessor = null;
    ball.noPickup = player;
    ball.noPickupT = 0.3;
    return EVENT_KICK;
  }

  function nearest(team, x, y, role) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team) continue;
      if (role && p.role === role) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /** Steer `p` toward (tx, ty) at `speed`, with acceleration and a speed cap. */
  function steer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      p.vx *= Math.max(0, 1 - 8 * dt);
      p.vy *= Math.max(0, 1 - 8 * dt);
      return;
    }
    const wantX = (dx / d) * speed;
    const wantY = (dy / d) * speed;
    p.vx += clamp(wantX - p.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.vy += clamp(wantY - p.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > speed) {
      p.vx = (p.vx / sp) * speed;
      p.vy = (p.vy / sp) * speed;
    }
    if (sp > 20) {
      p.face.x = p.vx / sp;
      p.face.y = p.vy / sp;
    }
  }

  function movePlayer(p, dt) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
    p.y = clamp(p.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
    if (p.shield > 0) p.shield -= dt;
    // tackleTimer is NOT decayed here: it only grows while its owner stays in tackling range
    // (stepPossession resets it the moment the owner leaves range), so it can reach the steal.
  }

  /** Push overlapping players apart so the pack never sits in one spot. */
  function separate() {
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function aiCarrier(p, dt) {
    p.thinkTimer -= dt;
    if (p.thinkTimer > 0) return 0;
    p.thinkTimer = AI.think;
    const gx = attackGoalX(p.team);
    const dGoal = dist(p.x, p.y, gx, CY);
    if (dGoal < AI.shootRange) return shoot(p);
    const presser = nearest(p.team === 'blue' ? 'red' : 'blue', p.x, p.y);
    if (presser && dist(presser.x, presser.y, p.x, p.y) < AI.passPressure) return pass(p);
    return 0;
  }

  function aiMove(p, dt) {
    const dir = p.team === 'blue' ? 1 : -1;
    const hasBall = ball.possessor && ball.possessor.team === p.team;
    const oppHasBall = ball.possessor && ball.possessor.team !== p.team;
    if (p.role === 'gk') {
      const ownX = p.team === 'blue' ? PITCH.x + 34 : PITCH.x + PITCH.width - 34;
      const danger = ball.possessor !== null && ball.possessor.team !== p.team
        ? dist(ball.x, ball.y, ownX, CY) < 190
        : !ball.possessor && dist(ball.x, ball.y, ownX, CY) < 150;
      if (danger) {
        steer(p, ball.x, ball.y, PLAYER.keeperSpeed, dt);
      } else {
        steer(p, ownX, clamp(ball.y, MOUTH_TOP - 46, MOUTH_BOTTOM + 46), PLAYER.keeperSpeed * 0.7, dt);
      }
      return;
    }
    if (ball.possessor === p) {
      // Dribble at the goal, drifting away from the nearest defender.
      const gx = attackGoalX(p.team);
      let ty = CY + (p.y - CY) * 0.4;
      const presser = nearest(p.team === 'blue' ? 'red' : 'blue', p.x, p.y);
      if (presser && dist(presser.x, presser.y, p.x, p.y) < 70) {
        ty += presser.y < p.y ? 60 : -60;
      }
      steer(p, gx - dir * 40, clamp(ty, PITCH.y + 40, PITCH.y + PITCH.height - 40), PLAYER.dribbleSpeed, dt);
      return;
    }
    if (hasBall) {
      // Support: push upfield of the ball, spread across the pitch.
      const tx = clamp(ball.x + dir * 150, PITCH.x + 80, PITCH.x + PITCH.width - 80);
      const ty = clamp(p.home.y + (ball.y - CY) * 0.25, PITCH.y + 50, PITCH.y + PITCH.height - 50);
      steer(p, tx, ty, PLAYER.speed * 0.75, dt);
      return;
    }
    if (oppHasBall) {
      const chaser = nearest(p.team, ball.x, ball.y, 'gk');
      if (chaser === p) steer(p, ball.x, ball.y, PLAYER.speed, dt);
      else steer(p, p.home.x + dir * 60, p.home.y, PLAYER.speed * 0.7, dt);
      return;
    }
    // Loose ball: the nearest outfield player of each team chases it.
    const chaser = nearest(p.team, ball.x, ball.y, 'gk');
    if (chaser === p) steer(p, ball.x, ball.y, PLAYER.speed, dt);
    else steer(p, p.home.x, p.home.y, PLAYER.speed * 0.6, dt);
  }

  function stepBall(dt) {
    let events = 0;
    if (ball.possessor) return events;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const drag = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    // Goal posts: small hard circles the ball bounces off.
    const posts = [
      [PITCH.x, MOUTH_TOP], [PITCH.x, MOUTH_BOTTOM],
      [PITCH.x + PITCH.width, MOUTH_TOP], [PITCH.x + PITCH.width, MOUTH_BOTTOM],
    ];
    for (const [px, py] of posts) {
      const d = dist(ball.x, ball.y, px, py);
      if (d < BALL.radius + GOAL.post && d > 0.01) {
        const nx = (ball.x - px) / d;
        const ny = (ball.y - py) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.7;
          ball.vy *= 0.7;
        }
      }
    }
    // Goals: across the line inside the mouth.
    if (ball.x - BALL.radius < PITCH.x && ball.y > MOUTH_TOP && ball.y < MOUTH_BOTTOM) {
      return finishGoal('red');
    }
    if (ball.x + BALL.radius > PITCH.x + PITCH.width && ball.y > MOUTH_TOP && ball.y < MOUTH_BOTTOM) {
      return finishGoal('blue');
    }
    // Walls: bounce everywhere else (no event: a bounce is not a kick).
    if (ball.x - BALL.radius < PITCH.x) {
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.62;
    } else if (ball.x + BALL.radius > PITCH.x + PITCH.width) {
      ball.x = PITCH.x + PITCH.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.62;
    }
    if (ball.y - BALL.radius < PITCH.y) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.62;
    } else if (ball.y + BALL.radius > PITCH.y + PITCH.height) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.62;
    }
    return events;
  }

  function finishGoal(team) {
    state.score[team] += 1;
    state.goalTeam = team;
    state.phase = 'goal';
    state.goalTimer = GOAL_FREEZE;
    ball.vx = 0;
    ball.vy = 0;
    return EVENT_GOAL;
  }

  function stepPossession(dt) {
    let events = 0;
    if (ball.noPickupT > 0) {
      ball.noPickupT -= dt;
      if (ball.noPickupT <= 0) ball.noPickup = null;
    }
    const carrier = ball.possessor;
    if (carrier) {
      state.possessionTime[carrier.team] += dt;
      // The ball rides just ahead of its carrier.
      ball.x = carrier.x + carrier.face.x * (PLAYER.radius + BALL.radius + 1);
      ball.y = carrier.y + carrier.face.y * (PLAYER.radius + BALL.radius + 1);
      // Tackles: an opponent in range for long enough wins the ball.
      for (const opp of players) {
        if (opp.team === carrier.team || opp.shield > 0) continue;
        if (dist(opp.x, opp.y, carrier.x, carrier.y) < PLAYER.tackleRange) {
          opp.tackleTimer += dt;
          if (opp.tackleTimer >= PLAYER.tackleTime) {
            opp.tackleTimer = 0;
            carrier.shield = PLAYER.shield;
            opp.shield = PLAYER.shield;
            ball.possessor = opp;
            events |= EVENT_TACKLE;
            break;
          }
        } else {
          opp.tackleTimer = 0;
        }
      }
      return events;
    }
    // Loose ball: the nearest player inside range, slow enough, picks it up.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < PLAYER.pickupSpeed) {
      let best = null;
      let bestD = Infinity;
      for (const p of players) {
        if (p === ball.noPickup) continue;
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < PLAYER.pickupRange && d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best) {
        ball.possessor = best;
        ball.vx = 0;
        ball.vy = 0;
        // A keeper smothering a loose ball clears it upfield at once.
        if (best.role === 'gk') {
          const dir = best.team === 'blue' ? 1 : -1;
          ball.vx = dir * 520;
          ball.vy = (random() - 0.5) * 260;
          ball.possessor = null;
          ball.noPickup = best;
          ball.noPickupT = 0.4;
          events |= EVENT_KICK;
        }
      }
    } else {
      // A fast ball at the keeper's gloves is parried, not caught.
      for (const p of players) {
        if (p.role !== 'gk') continue;
        if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 6) {
          const dir = p.team === 'blue' ? 1 : -1;
          ball.vx = dir * 380 + (random() - 0.5) * 200;
          ball.vy = (p.y < CY ? -1 : 1) * (160 + random() * 160);
          ball.noPickup = p;
          ball.noPickupT = 0.5;
          events |= EVENT_SAVE;
          break;
        }
      }
    }
    return events;
  }

  /**
   * One fixed step. `input` is the controlled player's intent ({mx, my, shoot, pass}) or
   * null for a pure simulation step. Returns event bit flags.
   */
  function step(dt, input) {
    let events = 0;
    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) {
        kickoff(state.goalTeam === 'blue' ? 'red' : 'blue');
        state.phase = 'play';
      }
      for (const p of players) {
        p.vx *= Math.max(0, 1 - 6 * dt);
        p.vy *= Math.max(0, 1 - 6 * dt);
        movePlayer(p, dt);
      }
      separate();
      return events;
    }
    state.clock += dt;

    // The controlled player is the blue outfielder nearest the ball (auto-switch).
    const controlled = nearest('blue', ball.x, ball.y, 'gk') ?? players[4];
    state.controlled = players.indexOf(controlled);

    if (input && ball.possessor === controlled) {
      if (input.shoot) events |= shoot(controlled);
      else if (input.pass) events |= pass(controlled);
    }

    for (const p of players) {
      if (p === controlled && input) {
        const len = Math.hypot(input.mx, input.my);
        if (len > 0.01) {
          steer(p, p.x + (input.mx / len) * 100, p.y + (input.my / len) * 100,
            ball.possessor === p ? PLAYER.dribbleSpeed : PLAYER.speed, dt);
        } else {
          p.vx *= Math.max(0, 1 - 8 * dt);
          p.vy *= Math.max(0, 1 - 8 * dt);
        }
      } else if (ball.possessor === p && p.team === 'red') {
        events |= aiCarrier(p, dt);
        aiMove(p, dt);
      } else {
        aiMove(p, dt);
      }
    }
    for (const p of players) movePlayer(p, dt);
    separate();

    events |= stepBall(dt);
    events |= stepPossession(dt);

    if (state.clock >= MATCH_SECONDS) events |= EVENT_OVER;
    return events;
  }

  reset();
  return { state, reset, step, kickoff };
}
