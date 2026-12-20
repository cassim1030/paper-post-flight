// test-mechanics.mjs — advisor-consensus fall/death design checks
// (pure world model, deterministic). Run: node tools/test-mechanics.mjs
import { createGame, startRun, step, continueGame, restartLevel,
  hurtCourier, LEVELS, BOUNCE_Y } from '../game/src/world.js';

let fails = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
  if (!cond) fails++;
};
const DT = 1 / 60;

// 1. Acceptance: hold down continuously -> GAME OVER within ~12s,
//    and the level cannot be skipped by falling (dist << level len).
{
  const g = createGame(1, 'normal'); startRun(g);
  let t = 0; const falls = [];
  while (g.mode === 'play' && t < 30) {
    const h = g.hull;
    step(g, { down: true }, DT); t += DT;
    if (g.hull < h) falls.push(+t.toFixed(2));
  }
  check('hold-down -> GAME OVER <=12s', g.mode === 'over' && t <= 12,
    `t=${t.toFixed(2)}s falls at ${falls.join('/')}s`);
  check('cannot fly past level by falling', g.dist < LEVELS[0].len / 2,
    `dist=${Math.round(g.dist)}/${LEVELS[0].len}`);
}

// 2. Single fall: -1 HP, bounce to ~40% height in 0.35s, 1.8s
//    invincibility, nearby enemy bullets cleared, game not paused.
{
  const g = createGame(2, 'normal'); startRun(g);
  g.courier.y = 470; g.courier.vy = 330;
  g.eshots.push({ x: g.courier.x + 80, y: 460, vx: -200, vy: 0, r: 9, grazed: false });
  g.eshots.push({ x: 900, y: 120, vx: -200, vy: 0, r: 9, grazed: false });
  const hull0 = g.hull, dist0 = g.dist;
  let guard = 0;
  while (g.courier.bounceT <= 0 && guard++ < 60) step(g, { down: true }, DT);
  check('fall costs exactly 1 HP', g.hull === hull0 - 1, `hull ${hull0}->${g.hull}`);
  check('nearby ink cleared, far ink kept', g.eshots.length === 1,
    `eshots left=${g.eshots.length}`);
  check('invincibility ~1.8s', g.courier.invuln > 1.7 && g.courier.invuln <= 1.8,
    `invuln=${g.courier.invuln.toFixed(2)}`);
  let bt = 0;
  while (g.courier.bounceT > 0 && bt < 1) { step(g, { down: true }, DT); bt += DT; }
  check('bounce reaches 40% height in ~0.35s',
    Math.abs(g.courier.y - BOUNCE_Y) <= 2 && bt <= 0.37,
    `y=${Math.round(g.courier.y)} target=${BOUNCE_Y} t=${bt.toFixed(2)}s`);
  check('no wait/pause during bounce (world scrolled)', g.dist > dist0,
    `dist ${Math.round(dist0)}->${Math.round(g.dist)}`);
}

// 3. HP zero on level 2: GAME OVER stays level 2; Continue = checkpoint
//    respawn in level 2 with -25% score; Restart = level 2 start with
//    score back to the level-entry snapshot. Never level 1.
{
  const g = createGame(3, 'normal'); startRun(g);
  g.levelIdx = 1; g.levelStartScore = 20000; g.score = 40000;
  g.dist = LEVELS[1].len; g.bossSpawned = true; // boss checkpoint reached
  g.hull = 1; hurtCourier(g);
  check('HP 0 -> GAME OVER on level 2', g.mode === 'over' && g.levelIdx === 1);
  check('continue available (3/level)', g.continuesLeft === 3);
  const ok = continueGame(g);
  check('continue respawns at Lv2 boss checkpoint, -25% score',
    ok && g.mode === 'play' && g.levelIdx === 1 && g.dist === LEVELS[1].len
      && g.score === 30000 && g.hull === g.diff.hull && g.continuesLeft === 2,
    `score=${g.score} continuesLeft=${g.continuesLeft}`);
  g.hull = 1; g.courier.invuln = 0; hurtCourier(g);
  check('second death still GAME OVER Lv2', g.mode === 'over' && g.levelIdx === 1);
  restartLevel(g);
  check('restart stays Lv2 start, score=snapshot, continues refilled',
    g.mode === 'play' && g.levelIdx === 1 && g.dist === 0
      && g.score === 20000 && g.continuesLeft === 3,
    `score=${g.score} continuesLeft=${g.continuesLeft}`);
}

// 4. Continues exhausted: continueGame refuses (menu option disabled),
//    mode stays GAME OVER; restart still works.
{
  const g = createGame(4, 'normal'); startRun(g);
  for (let i = 0; i < 3; i++) {
    g.hull = 1; g.courier.invuln = 0; hurtCourier(g);
    if (!continueGame(g)) check(`continue ${i + 1} accepted`, false);
  }
  g.hull = 1; g.courier.invuln = 0; hurtCourier(g);
  check('4th death: continues exhausted', g.mode === 'over' && g.continuesLeft === 0);
  check('continue refused when exhausted', continueGame(g) === false && g.mode === 'over');
  step(g, { confirm: true }, DT);
  check('confirm input also cannot continue', g.mode === 'over');
  step(g, { restart: true }, DT);
  check('restart input recovers to play', g.mode === 'play' && g.continuesLeft === 3);
}

console.log(fails ? `${fails} FAILURES` : 'ALL PASS');
process.exit(fails ? 1 : 0);
