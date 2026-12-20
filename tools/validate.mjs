// validate.mjs — headless balance check for PAPER POST.
// An autopilot (aim at foes/boss core, chase rings/capsules, dodge ink,
// panic-bomb) flies 200 seeded Normal runs through the pure world model.
// Gate: >=190 wins, so "beatable on Normal" is measured, not claimed.
// Death = GAME OVER menu: the bot Continues at the checkpoint while
// the level's 3 continues last, then Restarts the level (same options
// a player has; no auto-respawn).
import { createGame, startRun, step, BOSS_CORE } from '../game/src/world.js';

function autopilot(g) {
  const c = g.courier;
  if (g.mode === 'clear') return { confirm: true };
  if (g.mode === 'over') return g.continuesLeft > 0 ? { confirm: true } : { restart: true };
  let targetY = 270;
  const capsule = g.capsules[0];
  const ring = g.rings.find((r) => !r.got && r.x > c.x - 10);
  if (capsule) targetY = capsule.y;
  else if (ring) targetY = ring.y;
  if (g.boss && g.boss.entered) {
    targetY = g.boss.y + BOSS_CORE[g.boss.kind].dy; // sit on the weak core
  } else {
    const foe = g.foes.filter((f) => f.x > c.x + 70).sort((a, b) => a.x - b.x)[0];
    if (foe && (!ring || foe.x < ring.x + 160)) targetY = foe.y;
  }
  // Dodge ink: predict where each shot crosses our column.
  for (const s of g.eshots) {
    if (s.vx < -40 && s.x > c.x && s.x < c.x + 360) {
      const tHit = (s.x - c.x) / -s.vx;
      const yAt = s.y + s.vy * tHit;
      if (Math.abs(yAt - c.y) < 64) targetY = c.y + (c.y < yAt ? -130 : 130);
    }
  }
  for (const f of g.foes) {
    if (f.x > c.x && f.x < c.x + 170 && Math.abs(f.y - c.y) < 70) {
      targetY = c.y + (c.y < f.y ? -125 : 125);
    }
  }
  if (g.boss && g.boss.dash > 0.25 && Math.abs(g.boss.y - c.y) < 150) {
    targetY = c.y < 270 ? 90 : 450;
  }
  targetY = Math.max(80, Math.min(460, targetY));
  const danger = g.eshots.filter((s) => Math.hypot(s.x - c.x, s.y - c.y) < 140).length;
  return {
    climb: c.y + c.vy * 0.2 > targetY + 5,
    throttle: 0,
    fire: true,
    bomb: g.bombs > 0 && (danger >= 4 || (g.hull <= 1 && danger >= 2)),
    confirm: false,
  };
}

const N = 200;
let wins = 0, score = 0, kills = 0, rings = 0, graze = 0, chains = 0, respawns = 0, continues = 0, restarts = 0;
const reasons = {};
for (let seed = 1; seed <= N; seed++) {
  const g = createGame(seed * 7919, 'normal');
  startRun(g);
  for (let i = 0; i < 60 * 300 && ['play', 'clear', 'over'].includes(g.mode); i++) {
    step(g, autopilot(g), 1 / 60);
    g.events.length = 0;
  }
  if (g.mode === 'win') wins++;
  else reasons[`${g.mode}@lv${g.levelIdx + 1}`] = (reasons[`${g.mode}@lv${g.levelIdx + 1}`] || 0) + 1;
  score += g.score; kills += g.kills; rings += g.ringsGot;
  graze += g.graze; chains += g.bestChain; respawns += g.respawns; continues += g.continues; restarts += g.restarts;
}
console.log(`runs ${N}  wins ${wins} (${(wins / N * 100).toFixed(0)}%)  respawns ${respawns}  continues ${continues}  restarts ${restarts}  fails ${JSON.stringify(reasons)}`);
console.log(`avg score ${Math.round(score / N)}  avg kills ${(kills / N).toFixed(1)}  avg rings ${(rings / N).toFixed(1)}  avg graze ${(graze / N).toFixed(1)}  avg best-chain ${(chains / N).toFixed(1)}`);
if (wins < 190) { console.error(`FAIL: ${wins}/200 wins < 190 gate`); process.exit(1); }
console.log('ALL PASS');
