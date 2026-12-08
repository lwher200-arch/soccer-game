# Ember League — Five-a-Side Nights

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/lwher200-arch/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/lwher200-arch/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A five-a-side soccer game for the make.fun best-soccer-game bounty. You are
Ember FC (red) under the lights: build attacks with passes, charge your
shots, mind your stamina, and beat defences that press, block lanes and
change shape with the score — across a four-team mini league.

## Play

`node serve.ts` then open http://localhost:8080 — or serve `game/` with any
static server. No build step, no network, no dependencies.

- WASD / arrows move the ringed player (nearest teammate takes over; Space switches)
- J pass (aim with movement keys or click) · without the ball, J tackles
- Hold K to charge a shot, release to strike · L sprints on stamina
- Three passes in a row earn a combo shot bonus (numbered markers trace the chain)
- P pause · H help · M mute · three difficulties on the menu

Two 60-second halves on a 0–90' clock, with throw-ins, corners, goal kicks,
free kicks with a wall, diving keepers, tactic badges (PRESS HIGH / SIT DEEP),
a dense bouncing crowd, and half-time and full-time statistics. Every match
is a league matchday: three rounds against Harbour, Verdant and Crimson, the
other fixture simulated at full time, a live table, and a champion at the end.
