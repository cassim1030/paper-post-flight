// PAPER POST — pure world model (no DOM). A fox courier on a paper plane
// shoots postage stamps through ink-blob monsters over floating post
// towns. Three levels, a boss each, MISSION COMPLETE between them.
// Deterministic per seed so tools/validate.mjs can autopilot 200 runs.

export const VIEW_W = 960;
export const VIEW_H = 540;
// Chain window: 4.0s (was 2.6s — retest found it stingy; graze/kill/core
// hits refresh it, HUD bar reads the same constant).
export const CHAIN_WINDOW = 4.0;
// Advisor-consensus fall/death design (option C, 4/4):
// fall to the bottom = -1 HP, bounce to 40% screen height in 0.35s,
// 1.8s flashing invincibility vs ink, nearby enemy bullets cleared,
// no wait/pause. HP 0 = GAME OVER menu (Restart Level / Continue
// checkpoint x3 per level at -25% score / Title); no auto-respawn.
export const BOTTOM_Y = VIEW_H - 64;      // 476: fall trigger line
export const BOUNCE_Y = VIEW_H * 0.4;     // 216: bounce apex target
export const BOUNCE_TIME = 0.35;
export const FALL_INVULN = 1.8;
export const WARN_Y = 400;                // bottom warning zone top
export const MAX_CONTINUES = 3;           // per level (attempt)
// Mid-level checkpoint at half the route: a non-boss death after this
// point Continues here instead of rerunning the whole 5200-6000 route;
// the boss gate remains the final checkpoint.
export const CHECKPOINT_FRAC = 0.5;
export const checkpointAt = (lv) => Math.round(lv.len * CHECKPOINT_FRAC);

export const DIFFS = {
  easy:   { hull: 7, foeHp: 0.75, bossHp: 0.8,  shotSpeed: 0.8,  waveGap: 1.25, scoreMul: 0.8 },
  normal: { hull: 5, foeHp: 1,    bossHp: 1,    shotSpeed: 1,    waveGap: 1,    scoreMul: 1 },
  hard:   { hull: 4, foeHp: 1.3,  bossHp: 1.25, shotSpeed: 1.18, waveGap: 0.82, scoreMul: 1.5 },
};

// Level table as data (game_level_design: layout decoupled from engine).
// isles: decor sequence, spaced ~1500px apart in the renderer (wide 1.7x
// spacing so towns read as landmarks, not a wall).
export const LEVELS = [
  { id: 1, len: 5200, sky: 0,
    nameEn: 'Postbox Village', nameZh: '郵筒村上空',
    bossKind: 'inkking', bossEn: 'INK KING', bossZh: '墨水大王', bossHp: 1100,
    isles: ['isle-postbox', 'isle-windmill', 'isle-cottage', 'isle-balloon'],
    foes: ['imp', 'imp', 'bat'] },
  { id: 2, len: 5600, sky: 1,
    nameEn: 'Clock-Tower Town', nameZh: '鐘樓郵鎮',
    bossKind: 'envelope', bossEn: 'ENVELOPE KING', bossZh: '信封大王', bossHp: 1350,
    isles: ['isle-clock', 'isle-balloon', 'isle-postbox', 'isle-lighthouse'],
    foes: ['imp', 'bat', 'bat', 'tank'] },
  { id: 3, len: 6000, sky: 2,
    nameEn: 'Lighthouse Post Office', nameZh: '燈塔郵局',
    bossKind: 'owl', bossEn: 'CLOCK POSTMASTER', bossZh: '鐘樓郵局長', bossHp: 1500,
    isles: ['isle-lighthouse', 'isle-clock', 'isle-windmill', 'isle-clock'],
    foes: ['bat', 'imp', 'tank', 'bat'] },
];

const FOE = {
  imp:  { hp: 18, r: 30, score: 100, speed: 95 },
  bat:  { hp: 12, r: 27, score: 150, speed: 150 },
  tank: { hp: 70, r: 42, score: 400, speed: 55 },
};
// Weak-core offset from boss centre (stamp-seal core, x2 damage).
export const BOSS_CORE = {
  inkking:  { dx: -46, dy: -18, r: 34 },
  envelope: { dx: -38, dy: -34, r: 36 },
  owl:      { dx: -8,  dy: 52,  r: 34 },
};

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame(seed = 1, difficulty = 'normal') {
  const g = {
    seed, difficulty, diff: DIFFS[difficulty] || DIFFS.normal,
    mode: 'title', // title | play | clear | win | over (GAME OVER menu)
    levelIdx: 0, time: 0, scroll: 0, dist: 0,
    score: 0, kills: 0, ringsGot: 0, graze: 0,
    chain: 0, chainTimer: 0, bestChain: 0,
    hull: 5, respawns: 0, continues: 0, continuesLeft: MAX_CONTINUES, restarts: 0,
    levelStartScore: 0, levelStartStats: null, respawnBanner: 0, bombs: 3, shotLv: 1, option: false,
    checkpoint: 0, checkpointBanner: 0, // furthest Continue point this attempt
    courier: { x: 185, y: 270, vy: 0, invuln: 0, fireCd: 0, bombCd: 0, bounceT: 0, bounceFrom: 0 },
    speed: 215, // px/s scroll (throttle)
    foes: [], bullets: [], eshots: [], rings: [], capsules: [], fx: [],
    boss: null, warning: 0, bossSpawned: false,
    waveAt: 500, ringAt: 900, killsSinceCapsule: 0,
    hitstop: 0, flash: 0, shake: 0, endReason: '', levelBanner: 0,
    events: [], rng: mulberry(seed * 2654435761),
    clearStats: null,
  };
  return g;
}

export function startRun(g) {
  const fresh = createGame(g.seed, g.difficulty);
  Object.assign(g, fresh);
  g.hull = g.diff.hull;
  g.levelStartStats = { kills: 0, ringsGot: 0, graze: 0, bestChain: 0 };
  g.levelBanner = 2.4;
  g.mode = 'play';
  return g;
}

function snapshotLevelStart(g) {
  g.levelStartScore = g.score;
  g.levelStartStats = { kills: g.kills, ringsGot: g.ringsGot, graze: g.graze, bestChain: g.bestChain };
}
function nextLevel(g) {
  g.levelIdx++;
  g.checkpoint = 0; g.checkpointBanner = 0;
  g.continuesLeft = MAX_CONTINUES; // fresh 3 continues for the new town
  snapshotLevelStart(g);
  g.dist = 0; g.waveAt = 600; g.ringAt = 1000;
  g.foes = []; g.eshots = []; g.bullets = []; g.rings = []; g.capsules = [];
  g.boss = null; g.bossSpawned = false; g.warning = 0;
  g.hull = Math.min(g.diff.hull, g.hull + 2);
  g.bombs = Math.min(5, g.bombs + 1);
  g.courier.y = 270; g.courier.vy = 0; g.courier.invuln = 1.2;
  g.levelBanner = 2.4;
  g.mode = 'play';
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const chainMul = (g) => 1 + Math.min(g.chain, 50) * 0.1;

function addScore(g, base) {
  g.score += Math.round(base * chainMul(g) * g.diff.scoreMul);
}
function bumpChain(g, n = 1) {
  g.chain += n; g.chainTimer = CHAIN_WINDOW;
  g.bestChain = Math.max(g.bestChain, g.chain);
}
function burst(g, x, y, kind = 'boom', scale = 1) {
  g.fx.push({ kind, x, y, t: 0, life: kind === 'boom' ? 0.45 : 0.7, scale });
}

function spawnWave(g) {
  const lv = LEVELS[g.levelIdx];
  const kind = lv.foes[Math.floor(g.rng() * lv.foes.length)];
  const cy = 120 + g.rng() * 300;
  const form = Math.floor(g.rng() * 3);
  const mk = (k, x, y, phase) => g.foes.push({
    kind: k, x, y, baseY: y, hp: Math.round(FOE[k].hp * g.diff.foeHp),
    maxHp: Math.round(FOE[k].hp * g.diff.foeHp), r: FOE[k].r,
    t: 0, phase, shootCd: 1.2 + g.rng() * 1.6, flash: 0,
  });
  if (kind === 'tank') {
    mk('tank', 1030, cy, 0);
    mk('imp', 1110, cy - 85, 1); mk('imp', 1110, cy + 85, 2);
  } else if (form === 0) {           // line
    for (let i = 0; i < 5; i++) mk(kind, 1010 + i * 74, cy, i * 0.7);
  } else if (form === 1) {           // V
    for (let i = 0; i < 5; i++) mk(kind, 1010 + Math.abs(i - 2) * 66, cy + (i - 2) * 56, i);
  } else {                           // sine column
    for (let i = 0; i < 4; i++) mk(kind, 1010 + i * 60, cy + Math.sin(i * 1.4) * 70, i * 1.4);
  }
}

function spawnRings(g) {
  const cy = 130 + g.rng() * 280;
  const arc = g.rng() < 0.5;
  for (let i = 0; i < 5; i++) {
    g.rings.push({
      x: 1010 + i * 86,
      y: arc ? cy + Math.sin(i / 4 * Math.PI) * -64 : cy,
      got: false, t: g.rng() * 6,
    });
  }
}

// Boss-entry power floor (retest must-fix): measured boss-only TTK at
// Lv1 is 62-90s and Lv2-without-options 25-42s — a wall, not a fight —
// while Lv2+OPT is 10.6/12.4/18.2s and normal Lv3+OPT 8.4/10.6/14.2s.
// ~10% of autopilot runs reached boss 1 at Lv1, so entry guarantees
// Lv2 + option planes (same floor as the boss-checkpoint respawn).
function bossPowerFloor(g) {
  if (g.shotLv < 2 || !g.option) g.events.push('power');
  g.shotLv = Math.max(g.shotLv, 2);
  g.option = true;
}

function spawnBoss(g) {
  const lv = LEVELS[g.levelIdx];
  bossPowerFloor(g);
  g.rings = []; // collectible spawning already pauses at the boss gate;
  // clear leftovers so the duel has no ring distraction (P-capsule relief
  // drops during the fight are the deliberate exception, see below).
  g.boss = {
    kind: lv.bossKind, x: 1120, y: 262, baseY: 262,
    hp: Math.round(lv.bossHp * g.diff.bossHp),
    maxHp: Math.round(lv.bossHp * g.diff.bossHp),
    r: 104, t: 0, entered: false, atkCd: 1.6, summonCd: 5, dropCd: 12,
    phase: 1, dash: 0, flash: 0,
  };
  g.bossSpawned = true;
}

// Phase-2 ring burst: a full ink ring with a gap aimed at the courier,
// so it reads as a pattern to thread, not a wall. Slower than aimed ink.
function ringBurst(g) {
  const b = g.boss, c = g.courier;
  const aimed = Math.atan2(c.y - b.y, c.x - b.x);
  const off = g.rng() * Math.PI * 2;
  const spd = 165 * g.diff.shotSpeed;
  for (let i = 0; i < 16; i++) {
    const ang = off + i / 16 * Math.PI * 2;
    let d = Math.abs(((ang - aimed) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
    if (d < 0.42) continue; // gap facing the player
    g.eshots.push({ x: b.x - 30, y: b.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 9, grazed: false });
  }
  g.events.push('espit');
}

function bossAttack(g) {
  const b = g.boss, c = g.courier;
  if (b.phase >= 2 && g.rng() < 0.25) { ringBurst(g); return; }
  const spd = 235 * g.diff.shotSpeed;
  const aimed = Math.atan2(c.y - b.y, c.x - b.x);
  const fire = (ang, s = spd) => g.eshots.push({
    x: b.x - 70, y: b.y, vx: Math.cos(ang) * s, vy: Math.sin(ang) * s, r: 9, grazed: false,
  });
  const roll = g.rng();
  if (b.kind === 'inkking') {
    if (roll < 0.55) { for (let i = -2; i <= 2; i++) fire(Math.PI + i * 0.24); }
    else { fire(aimed); fire(aimed - 0.16); fire(aimed + 0.16); }
  } else if (b.kind === 'envelope') {
    if (roll < 0.45) { for (let i = -3; i <= 3; i++) fire(Math.PI + i * 0.2); }
    else if (roll < 0.8) { for (let i = 0; i < 3; i++) fire(aimed + (i - 1) * 0.13, spd * 1.12); }
    else if (b.phase >= 2 && b.dash <= 0) { b.dash = 0.85; g.events.push('dash'); }
    else { for (let i = -2; i <= 2; i++) fire(Math.PI + i * 0.3); }
  } else { // owl postmaster
    if (roll < 0.4) { for (let i = -3; i <= 3; i++) fire(Math.PI + i * 0.18, spd * 1.05); }
    else if (roll < 0.75) { fire(aimed, spd * 1.2); fire(aimed - 0.22); fire(aimed + 0.22); }
    else if (b.phase >= 2 && b.dash <= 0) { b.dash = 0.8; g.events.push('dash'); }
    else { for (let i = 0; i < 8; i++) fire(Math.PI + (i / 7 - 0.5) * 1.5); }
  }
  g.events.push('espit');
}

function hurt(g) {
  const c = g.courier;
  if (c.invuln > 0 || g.mode !== 'play') return;
  g.hull--; c.invuln = 1.6; g.chain = 0; g.chainTimer = 0;
  g.shake = 0.35; g.hitstop = Math.max(g.hitstop, 0.06);
  burst(g, c.x, c.y, 'boom', 0.8);
  g.events.push('hurt');
  // Dropping a stamp level stings, but floor at Lv2: with ~10s bosses a
  // drop to single-shot is a death spiral (measured: validator timeouts).
  if (g.shotLv > 2) g.shotLv--;
  if (g.hull <= 0) die(g);
}

// HP zero = GAME OVER menu, in THIS level. No auto-respawn, no lives:
// the player chooses Restart Level (level start, score back to the
// level-entry snapshot), Continue (checkpoint respawn, max 3 per
// level, -25% score) or Title. Death on level 2 never returns to Lv1.
function die(g) {
  // Menu screens must be rock-stable: kill every transient effect so
  // the GAME OVER panel never jitters (shake only decays in play,
  // so a leftover value would shake the menu forever).
  g.shake = 0; g.flash = 0; g.hitstop = 0;
  g.chain = 0; g.chainTimer = 0;
  g.courier.bounceT = 0;
  g.mode = 'over';
  g.events.push('over');
}
// Falling to the bottom always costs 1 HP — even while flashing from a
// previous fall (the 1.8s invincibility protects against ink/enemies,
// not the ground), so holding down drains HP to GAME OVER in seconds
// and bottom-skimming can never skip a level. The bounce is a fixed
// 0.35s ease-out back to 40% screen height; the world keeps scrolling
// and firing throughout (no wait/pause), nearby ink is cleared.
function fallToBottom(g) {
  const c = g.courier;
  c.y = BOTTOM_Y;
  g.hull--;
  g.shake = Math.max(g.shake, 0.35);
  burst(g, c.x, c.y, 'boom', 0.9);
  g.eshots = g.eshots.filter((s) => Math.hypot(s.x - c.x, s.y - c.y) > 230);
  g.events.push('fall');
  if (g.hull <= 0) { die(g); return; }
  c.invuln = FALL_INVULN;
  c.bounceT = BOUNCE_TIME;
  c.bounceFrom = BOTTOM_Y;
}
export function respawn(g) {
  const atBoss = g.bossSpawned || g.warning > 0 || g.dist >= LEVELS[g.levelIdx].len;
  g.respawns++;
  g.foes = []; g.eshots = []; g.bullets = []; g.rings = []; g.capsules = [];
  g.hull = g.diff.hull;
  g.bombs = Math.max(g.bombs, 2);
  g.courier.y = 270; g.courier.vy = 0; g.courier.invuln = 2.5; g.courier.bounceT = 0;
  g.boss = null;
  if (atBoss) {
    g.checkpoint = LEVELS[g.levelIdx].len;
    g.dist = LEVELS[g.levelIdx].len; g.bossSpawned = true; g.warning = 1.4;
    // Checkpoint power floor: re-entering a ~10s boss at single-shot is a
    // death spiral, not a challenge (validator death-loops measured).
    g.shotLv = Math.max(g.shotLv, 2); g.option = true;
  }
  else if (g.checkpoint > 0) {
    // Mid-level checkpoint respawn: resume halfway, waves/rings re-arm
    // just ahead so the courier is not dropped into a spawn wall.
    g.dist = g.checkpoint; g.waveAt = g.checkpoint + 520;
    g.ringAt = g.checkpoint + 800; g.warning = 0; g.bossSpawned = false;
  }
  else { g.dist = 0; g.waveAt = 600; g.ringAt = 1000; g.warning = 0; }
  g.respawnBanner = 1.9;
  g.mode = 'play';
  g.events.push('respawn');
}
// Continue = checkpoint respawn in the SAME level, limited to
// MAX_CONTINUES per level attempt, -25% score. Returns false (menu
// option disabled) once the level's continues are exhausted.
export function continueGame(g) {
  if (g.continuesLeft <= 0) return false;
  g.continuesLeft--; g.continues++;
  g.score = Math.floor(g.score * 0.75);
  respawn(g);
  return true;
}
export function hurtCourier(g) { hurt(g); }

function killFoe(g, f) {
  g.kills++; bumpChain(g);
  addScore(g, FOE[f.kind].score);
  burst(g, f.x, f.y, 'boom', f.kind === 'tank' ? 1.5 : 1);
  g.events.push('boom');
  if (f.kind === 'tank') g.hitstop = Math.max(g.hitstop, 0.05);
  g.killsSinceCapsule++;
  if (f.kind === 'tank' || g.killsSinceCapsule >= 11) {
    g.killsSinceCapsule = 0;
    g.capsules.push({ x: f.x, y: f.y, t: 0 });
  }
}

function fireStamps(g) {
  const c = g.courier;
  const mk = (x, y, vy) => g.bullets.push({ x, y, vx: 640, vy, r: 11, rot: 0 });
  const lv = g.shotLv;
  if (lv === 1) mk(c.x + 52, c.y + 4, 0);
  else if (lv === 2) { mk(c.x + 52, c.y - 8, 0); mk(c.x + 52, c.y + 16, 0); }
  else { mk(c.x + 52, c.y + 4, 0); mk(c.x + 46, c.y - 6, -105); mk(c.x + 46, c.y + 14, 105); }
  if (g.option) { mk(c.x - 6, c.y - 52, 0); mk(c.x - 6, c.y + 60, 0); }
  g.events.push('shoot');
}

// input: {climb, down, throttle:-1|0|1, fire, bomb, confirm, restart}
export function step(g, input, dt) {
  if (g.mode === 'clear') {
    if (input.confirm) nextLevel(g);
    return;
  }
  if (g.mode === 'over') { // GAME OVER menu: restart / continue
    if (input.restart) restartLevel(g);
    // Enter/confirm = Continue while any remain; once exhausted it
    // falls through to Restart Level (matches SKY SHARK), never a
    // dead key on the menu.
    else if (input.confirm) { if (!continueGame(g)) restartLevel(g); }
    return;
  }
  if (g.mode !== 'play') return;
  if (g.hitstop > 0) { g.hitstop -= dt; return; }
  g.time += dt;
  g.respawnBanner = Math.max(0, g.respawnBanner - dt);
  g.checkpointBanner = Math.max(0, (g.checkpointBanner || 0) - dt);
  g.levelBanner = Math.max(0, (g.levelBanner || 0) - dt);
  const c = g.courier, lv = LEVELS[g.levelIdx];
  g.flash = Math.max(0, g.flash - dt * 2.4);
  g.shake = Math.max(0, g.shake - dt);
  if (g.chainTimer > 0) { g.chainTimer -= dt; if (g.chainTimer <= 0) g.chain = 0; }

  // --- courier flight: hold to climb, release to glide, down = dive ---
  if (c.bounceT > 0) {
    // Fall bounce: 0.35s ease-out from the bottom to 40% screen height.
    // Flight input is overridden for the bounce only; scrolling, firing
    // and enemies continue (no wait/pause).
    c.bounceT -= dt;
    const p = 1 - Math.max(0, c.bounceT) / BOUNCE_TIME;
    const ease = 1 - Math.pow(1 - p, 3);
    c.y = c.bounceFrom + (BOUNCE_Y - c.bounceFrom) * ease;
    c.vy = clamp(-(c.bounceFrom - BOUNCE_Y) * 3 * Math.pow(1 - p, 2) / BOUNCE_TIME, -330, 330);
    if (c.bounceT <= 0) { c.y = BOUNCE_Y; c.vy = -110; }
  } else {
    c.vy += (input.climb ? -980 : input.down ? 1250 : 760) * dt;
    c.vy = clamp(c.vy, -330, 330);
    c.y = clamp(c.y + c.vy * dt, 56, BOTTOM_Y);
    if (c.y <= 56) c.vy = Math.max(c.vy, 46); // soft ceiling, no crash
    if (c.y >= BOTTOM_Y) { // hit the bottom: -1 HP + bounce (or GAME OVER)
      fallToBottom(g);
      if (g.mode !== 'play') return;
    }
  }
  g.speed = clamp(g.speed + (input.throttle || 0) * 260 * dt, 140, 330);
  c.x = 150 + (g.speed - 140) / 190 * 90;
  c.invuln = Math.max(0, c.invuln - dt);
  c.fireCd -= dt; c.bombCd -= dt;
  if (input.fire && c.fireCd <= 0) { fireStamps(g); c.fireCd = 0.14; }
  if (input.bomb && g.bombs > 0 && c.bombCd <= 0) {
    g.bombs--; c.bombCd = 0.8; g.flash = 1; g.shake = 0.4; g.hitstop = 0.09;
    g.eshots = [];
    for (const f of g.foes) { f.hp -= 70; if (f.hp <= 0) killFoe(g, f); }
    g.foes = g.foes.filter((f) => f.hp > 0);
    if (g.boss && g.boss.entered) damageBoss(g, Math.max(55, Math.round(g.boss.maxHp * 0.07)), false);
    g.events.push('bomb');
    if (g.mode !== 'play') return;
  }

  // --- progression / spawning ---
  const bossActive = g.bossSpawned;
  if (!bossActive) {
    g.dist += g.speed * dt;
    g.scroll += g.speed * dt;
    const mid = checkpointAt(lv);
    if (g.checkpoint < mid && g.dist >= mid && g.dist < lv.len) {
      g.checkpoint = mid; g.checkpointBanner = 1.8;
      g.events.push('checkpoint');
    }
    if (g.dist >= g.waveAt && g.dist < lv.len - 500) {
      spawnWave(g);
      g.waveAt = g.dist + (640 + g.rng() * 260) * g.diff.waveGap;
    }
    if (g.dist >= g.ringAt && g.dist < lv.len - 700) {
      spawnRings(g);
      g.ringAt = g.dist + 1500 + g.rng() * 700;
    }
    if (g.dist >= lv.len && g.warning <= 0) {
      g.warning = 2.2; g.events.push('warn');
      bossPowerFloor(g); // floor lands with the WARNING, not mid-duel
    }
  } else {
    g.scroll += 46 * dt; // world drifts during the boss duel
  }
  if (g.warning > 0) {
    g.warning -= dt;
    if (g.warning <= 0 && !g.boss) spawnBoss(g);
  }

  // --- foes ---
  for (const f of g.foes) {
    f.t += dt; f.flash = Math.max(0, f.flash - dt * 6);
    const sp = FOE[f.kind].speed + (bossActive ? 0 : g.speed * 0.35);
    f.x -= sp * dt;
    if (f.kind === 'bat') f.y = f.baseY + Math.sin(f.t * 5 + f.phase) * 46;
    else if (f.kind === 'imp') f.y = f.baseY + Math.sin(f.t * 2.6 + f.phase) * 26;
    else f.y = f.baseY + Math.sin(f.t * 1.4) * 14;
    f.shootCd -= dt;
    if (f.shootCd <= 0 && f.x < 940 && f.x > c.x + 120) {
      f.shootCd = (f.kind === 'tank' ? 2.0 : 2.9) + g.rng() * 1.4;
      const ang = Math.atan2(c.y - f.y, c.x - f.x);
      const s = (f.kind === 'tank' ? 215 : 185) * g.diff.shotSpeed;
      g.eshots.push({ x: f.x - f.r * 0.6, y: f.y, vx: Math.cos(ang) * s, vy: Math.sin(ang) * s, r: 9, grazed: false });
      if (f.kind === 'tank') {
        g.eshots.push({ x: f.x - 20, y: f.y, vx: -s, vy: -52, r: 9, grazed: false });
        g.eshots.push({ x: f.x - 20, y: f.y, vx: -s, vy: 52, r: 9, grazed: false });
      }
      g.events.push('espit');
    }
    if (Math.hypot(f.x - c.x, f.y - c.y) < f.r + 26) { f.hp = 0; killFoe(g, f); hurt(g); }
  }
  g.foes = g.foes.filter((f) => f.hp > 0 && f.x > -90);

  // --- boss ---
  const b = g.boss;
  if (b) {
    b.t += dt; b.flash = Math.max(0, b.flash - dt * 6);
    if (!b.entered) {
      b.x -= 190 * dt;
      if (b.x <= 762) { // entrance演出 lands: shake + flash + roar event
        b.x = 762; b.entered = true;
        g.shake = Math.max(g.shake, 0.32); g.flash = Math.max(g.flash, 0.28);
        g.events.push('bossin');
      }
    } else if (b.dash > 0) {
      b.dash -= dt;
      const k = b.dash / 0.85;
      b.x = 762 - Math.sin((1 - k) * Math.PI) * 330;
      b.y += clamp(c.y - b.y, -1, 1) * 60 * dt;
    } else {
      b.x = 762 + Math.sin(b.t * 0.7) * 26;
      b.y = b.baseY + Math.sin(b.t * (b.phase === 2 ? 1.5 : 1.0)) * 108;
      b.atkCd -= dt;
      if (b.atkCd <= 0) {
        bossAttack(g);
        b.atkCd = (b.phase === 2 ? 1.25 : 1.7) * (g.difficulty === 'hard' ? 0.85 : 1);
      }
      // Low-firepower relief: every 12s of duel, a P capsule drifts in
      // if the courier is below Lv3 (phase-2 also drops one, below).
      b.dropCd -= dt;
      if (b.dropCd <= 0) {
        b.dropCd = 12;
        if (g.shotLv < 3) g.capsules.push({ x: b.x - 110, y: b.y, t: 0 });
      }
      b.summonCd -= dt;
      if (b.summonCd <= 0 && g.foes.length < 4) {
        b.summonCd = 6.5;
        for (let i = 0; i < 2; i++) {
          g.foes.push({ kind: 'imp', x: b.x - 60, y: b.y + (i ? 130 : -130),
            baseY: b.y + (i ? 130 : -130), hp: 18, maxHp: 18, r: 30, t: 0,
            phase: i * 2, shootCd: 2.4, flash: 0 });
        }
        g.events.push('summon');
      }
    }
    if (b.entered && Math.hypot(b.x - c.x, b.y - c.y) < b.r + 24) hurt(g);
  }

  // --- player stamps ---
  for (const s of g.bullets) { s.x += s.vx * dt; s.y += s.vy * dt; s.rot += dt * 9; }
  for (const s of g.bullets) {
    if (s.dead) continue;
    for (const f of g.foes) {
      if (Math.hypot(s.x - f.x, s.y - f.y) < f.r + s.r) {
        s.dead = true; f.hp -= 6; f.flash = 1;
        burst(g, s.x, s.y, 'spark', 0.5);
        if (f.hp <= 0) killFoe(g, f);
        break;
      }
    }
    if (!s.dead && b && b.entered && Math.hypot(s.x - b.x, s.y - b.y) < b.r + s.r) {
      const core = BOSS_CORE[b.kind];
      const onCore = Math.hypot(s.x - (b.x + core.dx), s.y - (b.y + core.dy)) < core.r + s.r;
      s.dead = true;
      burst(g, s.x, s.y, 'spark', onCore ? 0.9 : 0.55);
      damageBoss(g, onCore ? 12 : 6, onCore);
      if (g.mode !== 'play') return;
    }
  }
  g.bullets = g.bullets.filter((s) => !s.dead && s.x < VIEW_W + 60 && s.y > -40 && s.y < VIEW_H + 40);
  g.foes = g.foes.filter((f) => f.hp > 0);

  // --- enemy ink shots + graze ---
  for (const s of g.eshots) {
    s.x += s.vx * dt; s.y += s.vy * dt;
    const d = Math.hypot(s.x - c.x, s.y - c.y);
    if (!s.grazed && d < 58 && d >= 20) {
      s.grazed = true; g.graze++; bumpChain(g, 3); addScore(g, 50);
      g.events.push('graze');
    }
    if (d < 20) { s.dead = true; hurt(g); }
  }
  g.eshots = g.eshots.filter((s) => !s.dead && s.x > -50 && s.x < VIEW_W + 80 && s.y > -50 && s.y < VIEW_H + 50);

  // --- stamp rings + P capsules ---
  for (const r of g.rings) {
    r.x -= g.speed * dt; r.t += dt;
    if (!r.got && Math.hypot(r.x - c.x, r.y - c.y) < 52) {
      r.got = true; g.ringsGot++; bumpChain(g); addScore(g, 200);
      burst(g, r.x, r.y, 'spark', 1);
      g.events.push('ring');
    }
  }
  g.rings = g.rings.filter((r) => !r.got && r.x > -70);
  for (const p of g.capsules) {
    p.t += dt; p.x -= 105 * dt; p.y += Math.sin(p.t * 3.2) * 34 * dt;
    if (Math.hypot(p.x - c.x, p.y - c.y) < 54) {
      p.dead = true;
      if (g.shotLv < 4) g.shotLv++;
      else { g.bombs = Math.min(5, g.bombs + 1); addScore(g, 500); }
      if (g.shotLv >= 2) g.option = true;
      bumpChain(g, 3); g.events.push('power');
      burst(g, p.x, p.y, 'spark', 1.3);
    }
  }
  g.capsules = g.capsules.filter((p) => !p.dead && p.x > -70);

  for (const e of g.fx) e.t += dt;
  g.fx = g.fx.filter((e) => e.t < e.life);
}

function damageBoss(g, dmg, onCore) {
  const b = g.boss;
  if (!b) return;
  b.hp -= dmg; b.flash = 1;
  if (onCore) { bumpChain(g); addScore(g, 30); }
  if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
    b.phase = 2; g.events.push('phase'); g.shake = Math.max(g.shake, 0.25);
    ringBurst(g); // phase-2 opener: ring burst announces the new pattern
    burst(g, b.x, b.y, 'boom', 1.6);
    // Phase-2 P capsule: guaranteed mid-fight power relief (at max shot
    // it converts to a bomb + score, so it is never a dead pickup).
    g.capsules.push({ x: b.x - 110, y: b.y, t: 0 });
  }
  if (b.hp <= 0) {
    const lv = LEVELS[g.levelIdx];
    addScore(g, 3000 * lv.id);
    burst(g, b.x, b.y, 'boom', 3);
    burst(g, b.x - 70, b.y - 60, 'boom', 2);
    burst(g, b.x + 40, b.y + 70, 'boom', 2.2);
    g.hitstop = 0; g.shake = 0; g.flash = 0; // MISSION COMPLETE screen: no shake
    g.eshots = []; g.foes = [];
    g.boss = null;
    g.clearStats = {
      level: lv.id, score: g.score, kills: g.kills,
      rings: g.ringsGot, graze: g.graze, bestChain: g.bestChain,
      hull: g.hull, final: g.levelIdx >= LEVELS.length - 1,
    };
    g.mode = g.clearStats.final ? 'win' : 'clear';
    g.events.push(g.clearStats.final ? 'win' : 'clear');
  }
}

// "Restart Level" (pause menu or GAME OVER): back to THIS town's start
// — never another level. Score/stats return to the level-entry
// snapshot (no farming by dying), and the fresh attempt gets its own
// MAX_CONTINUES continues.
export function restartLevel(g) {
  g.restarts++;
  g.checkpoint = 0; g.checkpointBanner = 0;
  g.dist = 0; g.waveAt = 600; g.ringAt = 1000;
  g.foes = []; g.eshots = []; g.bullets = []; g.rings = []; g.capsules = [];
  g.boss = null; g.bossSpawned = false; g.warning = 0;
  g.hull = g.diff.hull; g.bombs = Math.max(g.bombs, 2);
  g.continuesLeft = MAX_CONTINUES;
  g.score = g.levelStartScore;
  if (g.levelStartStats) Object.assign(g, g.levelStartStats);
  g.chain = 0; g.chainTimer = 0;
  g.courier.y = 270; g.courier.vy = 0; g.courier.invuln = 1.5; g.courier.bounceT = 0;
  g.respawnBanner = 0; g.levelBanner = 2.4;
  g.mode = 'play';
  g.events.push('respawn');
}
