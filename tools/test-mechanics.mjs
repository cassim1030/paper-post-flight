// test-mechanics.mjs — advisor-consensus fall/death design checks
// (pure world model, deterministic). Run: node tools/test-mechanics.mjs
import { createGame, startRun, step, continueGame, restartLevel,
  hurtCourier, LEVELS, BOUNCE_Y, checkpointAt } from '../game/src/world.js';
import { bossDarkness } from '../game/src/render.js';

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
//    but Enter/confirm falls through to Restart Level (SKY SHARK parity).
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
  check('exhausted Enter = Restart Level', g.mode === 'play' && g.dist === 0
    && g.continuesLeft === 3 && g.checkpoint === 0,
    `mode=${g.mode} dist=${g.dist} continuesLeft=${g.continuesLeft}`);
}

// 5. Mid-level checkpoint: crossing half the route banks it; a non-boss
//    death past it Continues at halfway (-25%, 3/level), not the start;
//    death before it still Continues at the start; Restart clears it.
{
  const g = createGame(5, 'normal'); startRun(g);
  const mid = checkpointAt(LEVELS[0]); // 2600 of 5200
  g.dist = mid - 30; g.waveAt = 1e9; g.ringAt = 1e9;
  for (let i = 0; i < 30 && g.checkpoint < mid; i++) step(g, { climb: g.courier.y > 270 }, DT);
  check('crossing halfway banks checkpoint + banner', g.checkpoint === mid
    && g.checkpointBanner > 0 && g.events.includes('checkpoint'),
    `checkpoint=${g.checkpoint}/${mid} banner=${g.checkpointBanner.toFixed(2)}`);
  g.dist = 4300; g.score = 40000; g.hull = 1; g.courier.invuln = 0; hurtCourier(g);
  check('non-boss death past mid -> GAME OVER', g.mode === 'over' && g.levelIdx === 0);
  const ok = continueGame(g);
  check('continue respawns at MID checkpoint, -25%, 3->2 left',
    ok && g.mode === 'play' && g.dist === mid && g.score === 30000
      && g.continuesLeft === 2 && g.hull === g.diff.hull && !g.bossSpawned,
    `dist=${g.dist} score=${g.score} continuesLeft=${g.continuesLeft}`);
  g.hull = 1; g.courier.invuln = 0; hurtCourier(g);
  continueGame(g);
  check('second continue still mid checkpoint', g.dist === mid && g.continuesLeft === 1);
  restartLevel(g);
  check('restart clears checkpoint to level start', g.dist === 0 && g.checkpoint === 0
    && g.continuesLeft === 3);
  const g2 = createGame(6, 'normal'); startRun(g2);
  g2.dist = 2000; g2.hull = 1; hurtCourier(g2); continueGame(g2);
  check('death before mid continues at start', g2.dist === 0 && g2.mode === 'play');
}

// 6. Boss warning darken is front-loaded: starts before the WARNING
//    gate, most of the curve lands early, near-full by WARNING.
{
  const g = createGame(7, 'normal'); startRun(g);
  const len = LEVELS[0].len;
  g.dist = len - 1600;
  check('far from boss: no darken', bossDarkness(g) === 0);
  g.dist = len - 800; // 27% into the 1100 approach window
  const early = bossDarkness(g);
  check('approach darken front-loaded (>0.55 at 27% in)', early > 0.55,
    `darkness=${early.toFixed(2)}`);
  g.dist = len; g.warning = 2.2;
  check('WARNING start already >=0.85 dark', bossDarkness(g) >= 0.85,
    `darkness=${bossDarkness(g).toFixed(2)}`);
  g.warning = 0; g.boss = { entered: false };
  check('silhouette entrance full dark', bossDarkness(g) === 1);
  g.boss.entered = true;
  check('boss entered: darken lifts', bossDarkness(g) === 0);
}

console.log(fails ? `${fails} FAILURES` : 'ALL PASS');
process.exit(fails ? 1 : 0);
