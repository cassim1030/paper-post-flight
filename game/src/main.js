// PAPER POST — shell: input (keyboard/mouse/touch), persistence with
// localStorage try/catch + in-memory fallback (sandbox-iframe safe),
// fixed-step loop, and ?shot= staging for screenshots.
import { createGame, startRun, step, LEVELS, hurtCourier, restartLevel } from './world.js';
import { draw, loadAssets, UI } from './render.js';
import { unlockAudio, playEvent, startMusic, setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
loadAssets();

const store = (() => {
  const mem = {};
  let ok = false;
  try {
    localStorage.setItem('__pp_probe', '1');
    localStorage.removeItem('__pp_probe');
    ok = true;
  } catch { ok = false; }
  return {
    get(k, dflt) {
      try { return ok ? (localStorage.getItem(k) ?? dflt) : (mem[k] ?? dflt); }
      catch { return mem[k] ?? dflt; }
    },
    set(k, v) {
      mem[k] = v;
      try { if (ok) localStorage.setItem(k, v); } catch { /* memory fallback holds it */ }
    },
  };
})();

const params = new URLSearchParams(location.search);
const ui = {
  lang: params.get('lang') || store.get('pp_lang', 'zh'),
  difficulty: store.get('pp_diff', 'normal'),
  best: Number(store.get('pp_best', '0')) || 0,
  paused: false,
  time: 0,
};
if (!['en', 'zh'].includes(ui.lang)) ui.lang = 'zh';
if (!['easy', 'normal', 'hard'].includes(ui.difficulty)) ui.difficulty = 'normal';

const seed = Number(params.get('seed')) || (Math.floor(Math.random() * 1e9) + 1);
const game = createGame(seed, ui.difficulty);

function beginRun() {
  game.difficulty = ui.difficulty;
  startRun(game);
  ui.paused = false; setMuted(false);
  unlockAudio(); startMusic();
}
function setPaused(p) {
  ui.paused = p;
  setMuted(p); // sound muted while paused
  pointers.clear();
}

// --- screenshot staging (?shot=title|play|boss|clear|end) ---
function stageShot(name) {
  if (name === 'title') { game.mode = 'title'; return; }
  beginRun();
  game.levelIdx = 1; // Clock-Tower Town reads best vs the concept
  game.shotLv = 3; game.option = true; game.score = 12400;
  game.chain = 14; game.chainTimer = 2; game.kills = 23; game.ringsGot = 8;
  game.dist = 2600; game.scroll = 2600;
  game.courier.y = 262;
  const foe = (kind, x, y, hp) => game.foes.push({
    kind, x, y, baseY: y, hp, maxHp: hp, r: kind === 'tank' ? 42 : 30,
    t: 1, phase: x / 90, shootCd: 9, flash: 0,
  });
  foe('imp', 560, 196, 18); foe('imp', 640, 262, 18); foe('bat', 596, 340, 12);
  foe('tank', 760, 150, 70);
  for (let i = 0; i < 5; i++) game.rings.push({ x: 430 + i * 86, y: 400 - Math.sin(i / 4 * Math.PI) * 56, got: false, t: i });
  game.capsules.push({ x: 700, y: 420, t: 1 });
  for (let i = 0; i < 4; i++) game.bullets.push({ x: 300 + i * 64, y: 258 + (i % 2) * 18, vx: 640, vy: 0, r: 11, rot: i });
  if (name === 'boss') {
    game.foes = game.foes.slice(0, 2);
    game.dist = LEVELS[1].len; game.bossSpawned = true;
    game.boss = { kind: 'envelope', x: 762, y: 252, baseY: 262, hp: 210, maxHp: 340,
      r: 104, t: 2, entered: true, atkCd: 9, summonCd: 9, phase: 1, dash: 0, flash: 0 };
    game.eshots.push({ x: 560, y: 210, vx: -200, vy: 30, r: 9, grazed: false });
    game.eshots.push({ x: 610, y: 300, vx: -210, vy: -24, r: 9, grazed: false });
  }
  if (name === 'clear' || name === 'end') {
    game.foes = []; game.bullets = []; game.capsules = [];
    game.clearStats = { level: name === 'end' ? 3 : 2, score: 38600, kills: 61,
      rings: 14, graze: 19, bestChain: 32, hull: 4, final: name === 'end' };
    game.score = 38600;
    if (name === 'end') game.levelIdx = 2;
    game.mode = name === 'end' ? 'win' : 'clear';
  }
}
const shot = params.get('shot');
if (shot) stageShot(shot);

// --- input ---
const keys = new Set();
const pointers = new Map(); // id -> {x,y,role}
let bombQueued = false, confirmQueued = false;

const toGame = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * 960, y: (e.clientY - r.top) / r.height * 540 };
};
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const inCircle = (p, c) => Math.hypot(p.x - c.x, p.y - c.y) <= c.r + 8;

function toggleLang() {
  ui.lang = ui.lang === 'zh' ? 'en' : 'zh';
  store.set('pp_lang', ui.lang);
}
function pressConfirm() {
  if (game.mode === 'title') beginRun();
  else if (game.mode === 'clear' || game.mode === 'continue') confirmQueued = true;
  else if (game.mode === 'win' || game.mode === 'over') beginRun();
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio(); startMusic();
  const p = toGame(e);
  if (inRect(p, UI.lang)) { toggleLang(); return; }
  if (game.mode === 'title') {
    const diffs = ['easy', 'normal', 'hard'];
    const di = UI.diff.findIndex((r) => inRect(p, r));
    if (di >= 0) { ui.difficulty = diffs[di]; store.set('pp_diff', ui.difficulty); return; }
    if (inRect(p, UI.start)) { beginRun(); return; }
    return;
  }
  if (ui.paused) {
    if (inRect(p, UI.resume)) setPaused(false);
    else if (inRect(p, UI.restartLv)) { restartLevel(game); setPaused(false); }
    else if (inRect(p, UI.quitTitle)) { game.mode = 'title'; setPaused(false); }
    return;
  }
  if (game.mode === 'play' && inRect(p, UI.pauseBtn)) { setPaused(true); return; }
  if (game.mode !== 'play') {
    if (game.mode === 'continue' && inRect(p, UI.titleBtn)) { game.mode = 'title'; return; }
    if (inRect(p, UI.confirm)) pressConfirm();
    return;
  }
  let role = 'climb';
  if (inCircle(p, UI.fire)) role = 'fire';
  else if (inCircle(p, UI.bomb)) { role = 'bomb'; bombQueued = true; }
  pointers.set(e.pointerId, { ...p, role });
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  const cur = pointers.get(e.pointerId);
  if (cur) Object.assign(cur, toGame(e));
});
const release = (e) => pointers.delete(e.pointerId);
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  unlockAudio(); startMusic();
  if (e.code === 'KeyL') toggleLang();
  if (e.code === 'KeyT' && game.mode === 'continue') game.mode = 'title';
  if ((e.code === 'KeyP' || e.code === 'Escape') && game.mode === 'play') setPaused(!ui.paused);
  if (ui.paused && e.code === 'Enter') setPaused(false);
  if (ui.paused && e.code === 'KeyR') { restartLevel(game); setPaused(false); }
  if (ui.paused && (e.code === 'KeyT' || e.code === 'KeyQ')) { game.mode = 'title'; setPaused(false); }
  if (e.code === 'KeyX' || e.code === 'KeyK') bombQueued = true;
  if (e.code === 'Enter' || (e.code === 'Space' && game.mode !== 'play')) pressConfirm();
  if (game.mode === 'title' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
    ui.difficulty = ['easy', 'normal', 'hard'][Number(e.code.slice(-1)) - 1];
    store.set('pp_diff', ui.difficulty);
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));

function readInput() {
  const roles = new Set([...pointers.values()].map((p) => p.role));
  const mouseClimb = roles.has('climb');
  return {
    climb: keys.has('ArrowUp') || keys.has('KeyW') || mouseClimb,
    throttle: (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0)
            - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0),
    // mouse/touch hold on the field climbs AND fires; FIRE button fires only
    fire: keys.has('Space') || keys.has('KeyJ') || roles.has('fire') || mouseClimb,
    bomb: bombQueued,
    confirm: confirmQueued,
  };
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.mode === 'play' && !ui.paused) setPaused(true);
});
addEventListener('blur', () => {
  if (game.mode === 'play' && !ui.paused) setPaused(true);
});

// --- loop ---
let last = performance.now(), acc = 0, savedBestFor = '';
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!ui.paused) ui.time += dt;
  if (!ui.paused && !shot) {
    acc += dt;
    const input = readInput();
    let guard = 0;
    while (acc >= 1 / 60 && guard++ < 6) {
      step(game, input, 1 / 60);
      acc -= 1 / 60;
      input.bomb = false; input.confirm = false;
    }
    bombQueued = false; confirmQueued = false;
    for (const ev of game.events.splice(0)) playEvent(ev);
    if ((game.mode === 'win' || game.mode === 'over') && savedBestFor !== `${game.mode}:${game.score}`) {
      savedBestFor = `${game.mode}:${game.score}`;
      if (game.score > ui.best) { ui.best = game.score; store.set('pp_best', String(ui.best)); }
    }
    if (game.mode === 'title') game.scroll += dt * 26; // gentle backdrop drift
  }
  draw(ctx, game, ui);
}
requestAnimationFrame(frame);

// Test hook for headless playtests.
window.__paperPost = () => ({
  mode: game.mode, level: game.levelIdx + 1, score: game.score,
  hull: game.hull, shotLv: game.shotLv, kills: game.kills,
  rings: game.ringsGot, chain: game.chain, foes: game.foes.length,
  boss: game.boss ? { kind: game.boss.kind, hp: game.boss.hp, phase: game.boss.phase } : null,
  lives: game.lives, respawns: game.respawns, continues: game.continues,
  courierY: Math.round(game.courier.y), vy: Math.round(game.courier.vy),
  lang: ui.lang, difficulty: ui.difficulty, paused: ui.paused, dist: Math.round(game.dist),
});

// Debug handle for headless respawn/checkpoint verification.
window.__paperPostDebug = { game, hurtCourier };
