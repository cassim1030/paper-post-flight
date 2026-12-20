// PAPER POST — shell: input (keyboard/mouse/touch), persistence with
// localStorage try/catch + in-memory fallback (sandbox-iframe safe),
// fixed-step loop, and ?shot= staging for screenshots.
import { createGame, startRun, step, LEVELS, hurtCourier, restartLevel, continueGame } from './world.js';
import { draw, loadAssets, UI } from './render.js';
import { unlockAudio, playEvent, startMusic, setMuted, setMusicIntensity, musicState, setMusicDuck } from './audio.js';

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
  muted: store.get('pp_muted', '0') === '1',
  touchSeen: false,
  newBest: false,
  time: 0,
  resultsAt: -10, // stamped when clear/win/over is entered (count-up)
};
if (!['en', 'zh'].includes(ui.lang)) ui.lang = 'zh';
if (!['easy', 'normal', 'hard'].includes(ui.difficulty)) ui.difficulty = 'normal';

const seed = Number(params.get('seed')) || (Math.floor(Math.random() * 1e9) + 1);
const game = createGame(seed, ui.difficulty);

// Effective mute = user's M toggle OR paused. Neither overrides the other.
function applyMute() { setMuted(ui.muted || ui.paused); }
function toggleMute() {
  ui.muted = !ui.muted;
  store.set('pp_muted', ui.muted ? '1' : '0');
  applyMute();
}
function beginRun() {
  game.difficulty = ui.difficulty;
  startRun(game);
  setMusicDuck(false); // fresh run: BGM back to full
  ui.paused = false; ui.newBest = false;
  applyMute();
  unlockAudio(); startMusic();
}
function setPaused(p) {
  ui.paused = p;
  if (p) { game.shake = 0; game.flash = 0; } // frozen pause screen, no jitter
  applyMute(); // sound muted while paused (user mute still honoured)
  // Held inputs are NOT dropped: keys/pointers stay registered, so a
  // climb/fire held through pause resumes the moment you unpause.
  // (Pause-menu clicks never enter `pointers`, so they can't leak in.)
}

// --- screenshot staging (?shot=title|play|boss|clear|end) ---
function stageShot(name) {
  if (name === 'title') { game.mode = 'title'; return; }
  beginRun();
  game.levelIdx = 1; // Clock-Tower Town reads best vs the concept
  game.shotLv = 3; game.option = true; game.score = 12400;
  game.chain = 14; game.chainTimer = 2; game.kills = 23; game.ringsGot = 8;
  game.dist = 2600; game.scroll = 2600; game.levelBanner = 0;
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
    game.boss = { kind: 'envelope', x: 762, y: 252, baseY: 262, hp: 830, maxHp: 1350,
      r: 104, t: 2, entered: true, atkCd: 9, summonCd: 9, dropCd: 12, phase: 1, dash: 0, flash: 0 };
    game.eshots.push({ x: 560, y: 210, vx: -200, vy: 30, r: 9, grazed: false });
    game.eshots.push({ x: 610, y: 300, vx: -210, vy: -24, r: 9, grazed: false });
  }
  if (name === 'respawn') { // boss-checkpoint respawn banner vs boss pill
    game.dist = LEVELS[1].len; game.bossSpawned = true; game.respawnBanner = 1.9;
    game.boss = { kind: 'envelope', x: 762, y: 252, baseY: 262, hp: 1350, maxHp: 1350,
      r: 104, t: 2, entered: true, atkCd: 9, summonCd: 9, dropCd: 12, phase: 1, dash: 0, flash: 0 };
  }
  if (name === 'level') { game.levelBanner = 2.4; game.dist = 120; game.foes = []; game.rings = []; }
  if (name === 'over' || name === 'over0') { // GAME OVER menu, level 2
    game.mode = 'over'; game.continuesLeft = name === 'over0' ? 0 : 2;
  }
  if (name === 'bottom') { // low in the red warning zone, ink nearby
    game.courier.y = 438; game.courier.vy = 260;
    game.eshots.push({ x: 420, y: 400, vx: -200, vy: 40, r: 9, grazed: false });
    game.eshots.push({ x: 520, y: 452, vx: -210, vy: -20, r: 9, grazed: false });
  }
  if (name === 'warn') { // WARNING banner + darkened sky, boss not yet in
    game.foes = []; game.rings = []; game.dist = LEVELS[1].len;
    game.bossSpawned = true; game.warning = 1.6;
  }
  if (name === 'entrance') { // silhouette drifting in under dark sky
    game.foes = []; game.rings = []; game.dist = LEVELS[1].len;
    game.bossSpawned = true;
    game.boss = { kind: 'envelope', x: 905, y: 262, baseY: 262, hp: 1350, maxHp: 1350,
      r: 104, t: 1, entered: false, atkCd: 9, summonCd: 9, dropCd: 12, phase: 1, dash: 0, flash: 0 };
  }
  if (name === 'clear' || name === 'end') {
    game.foes = []; game.bullets = []; game.capsules = [];
    game.clearStats = { level: name === 'end' ? 3 : 2, score: 38600, kills: 61,
      rings: 14, graze: 19, bestChain: 32, hull: 4, final: name === 'end' };
    game.score = 38600;
    if (name === 'end') { game.levelIdx = 2; ui.newBest = true; ui.best = 38600; }
    game.dist = LEVELS[game.levelIdx].len; // boss beaten = goal reached
    game.mode = name === 'end' ? 'win' : 'clear';
  }
}
if (params.get('touch') === '1') ui.touchSeen = true; // screenshot staging
const shot = params.get('shot');
if (shot) stageShot(shot);

// --- input ---
const keys = new Set();
const pointers = new Map(); // id -> {x,y,role}
let bombUntil = 0, confirmQueued = false;
const queueBomb = () => { bombUntil = performance.now() + 950; }; // input buffer

const toGame = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * 960, y: (e.clientY - r.top) / r.height * 540 };
};
const inRect = (p, r, pad = 0) => p.x >= r.x - pad && p.x <= r.x + r.w + pad
  && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
const inCircle = (p, c) => Math.hypot(p.x - c.x, p.y - c.y) <= c.r + 8;

function toggleLang() {
  ui.lang = ui.lang === 'zh' ? 'en' : 'zh';
  store.set('pp_lang', ui.lang);
}
function pressConfirm() {
  if (game.mode === 'title') beginRun();
  // GAME OVER: Enter/Space = Continue (checkpoint) while continues
  // remain; exhausted = Restart Level (world step handles the fallthrough).
  else if (game.mode === 'clear' || game.mode === 'over') confirmQueued = true;
  else if (game.mode === 'win') beginRun();
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (e.pointerType === 'touch') ui.touchSeen = true; // reveals FIRE/BOMB
  unlockAudio(); startMusic();
  const p = toGame(e);
  if (inRect(p, UI.lang, 4)) { toggleLang(); return; }
  if (game.mode === 'title') {
    const diffs = ['easy', 'normal', 'hard'];
    const di = UI.diff.findIndex((r) => inRect(p, r, 3));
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
  if (game.mode === 'play' && inRect(p, UI.pauseBtn, 4)) { setPaused(true); return; }
  if (game.mode === 'play' && inRect(p, UI.muteBtn, 4)) { toggleMute(); return; }
  if (game.mode !== 'play') {
    if (game.mode === 'over') {
      if (inRect(p, UI.goRestart, 4)) restartLevel(game);
      else if (inRect(p, UI.goContinue, 4)) continueGame(game); // disabled at 0
      else if (inRect(p, UI.goTitle, 4)) game.mode = 'title';
      return;
    }
    if (inRect(p, UI.confirm, 4)) pressConfirm();
    return;
  }
  let role = 'climb';
  if (ui.touchSeen && inCircle(p, UI.fire)) role = 'fire';
  else if (ui.touchSeen && inCircle(p, UI.bomb)) { role = 'bomb'; queueBomb(); }
  pointers.set(e.pointerId, { ...p, role });
  try { canvas.setPointerCapture?.(e.pointerId); } catch { /* synthetic/inactive pointer */ }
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
  keys.add(e.code); // before the repeat guard: a key held through a
  if (e.repeat) return; // blur/pause re-registers instead of being lost
  unlockAudio(); startMusic();
  if (e.code === 'KeyL') toggleLang();
  if (e.code === 'KeyM') toggleMute();
  if (game.mode === 'over' && e.code === 'KeyR') restartLevel(game);
  if (game.mode === 'over' && e.code === 'KeyC') continueGame(game);
  if (game.mode === 'over' && e.code === 'KeyT') game.mode = 'title';
  if ((e.code === 'KeyP' || e.code === 'Escape') && game.mode === 'play') setPaused(!ui.paused);
  if (ui.paused && e.code === 'Enter') setPaused(false);
  if (ui.paused && e.code === 'KeyR') { restartLevel(game); setPaused(false); }
  if (ui.paused && (e.code === 'KeyT' || e.code === 'KeyQ')) { game.mode = 'title'; setPaused(false); }
  if (e.code === 'KeyX' || e.code === 'KeyK') queueBomb();
  if (e.code === 'Enter' || (e.code === 'Space' && game.mode !== 'play')) pressConfirm();
  if (game.mode === 'title' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
    ui.difficulty = ['easy', 'normal', 'hard'][Number(e.code.slice(-1)) - 1];
    store.set('pp_diff', ui.difficulty);
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));

// --- gamepad (standard mapping): stick/dpad climb+throttle, A/X fire,
// B/Y bomb, Start pause/confirm. Polled every frame, so held pad inputs
// survive pause exactly like held keys. ---
const pad = { climb: false, down: false, throttle: 0, fire: false, connected: false };
let padPrev = [];
function pollGamepad() {
  pad.climb = false; pad.down = false; pad.throttle = 0; pad.fire = false; pad.connected = false;
  let gp = null;
  try { gp = (navigator.getGamepads?.() || []).find((g) => g && g.connected); } catch { gp = null; }
  if (!gp) { padPrev = []; return; }
  pad.connected = true;
  const btn = (i) => !!gp.buttons?.[i]?.pressed;
  const edge = (i) => btn(i) && !padPrev[i];
  const ax = gp.axes?.[0] || 0, ay = gp.axes?.[1] || 0;
  pad.climb = ay < -0.35 || btn(12); // stick up / dpad up
  pad.down = ay > 0.35 || btn(13); // stick down / dpad down = dive
  pad.throttle = (ax > 0.35 || btn(15) ? 1 : 0) - (ax < -0.35 || btn(14) ? 1 : 0);
  pad.fire = btn(0) || btn(2); // A / X
  if ([0, 1, 2, 3, 9].some(edge)) { unlockAudio(); startMusic(); }
  if (edge(1) || edge(3)) { if (game.mode === 'play' && !ui.paused) queueBomb(); } // B / Y
  if (edge(9)) { // Start: pause in play, confirm elsewhere
    if (game.mode === 'play') setPaused(!ui.paused);
    else pressConfirm();
  }
  if (edge(0) && game.mode !== 'play') pressConfirm(); // A confirms menus
  else if (edge(0) && ui.paused) setPaused(false);
  padPrev = (gp.buttons || []).map((b) => !!b.pressed);
}

// Portrait control deck (DOM buttons under the canvas, see index.html):
// hold-to-climb / hold-to-fire fill the portrait screen with real
// controls instead of blank art, so portrait stays playable.
const deck = { climb: false, fire: false };
function bindDeck() {
  const hold = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    const on = (e) => { e.preventDefault(); ui.touchSeen = true; unlockAudio(); startMusic(); deck[key] = true; };
    const off = (e) => { e.preventDefault(); deck[key] = false; };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  hold('deckClimb', 'climb');
  hold('deckFire', 'fire');
  const tap = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); ui.touchSeen = true; unlockAudio(); startMusic(); fn();
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  tap('deckBomb', () => { if (game.mode === 'play' && !ui.paused) queueBomb(); });
  tap('deckConfirm', () => { if (!ui.paused) pressConfirm(); });
  tap('deckPause', () => { if (game.mode === 'play') setPaused(!ui.paused); });
}
bindDeck();

function readInput() {
  const roles = new Set([...pointers.values()].map((p) => p.role));
  const mouseClimb = roles.has('climb');
  return {
    climb: keys.has('ArrowUp') || keys.has('KeyW') || mouseClimb || pad.climb || deck.climb,
    down: keys.has('ArrowDown') || keys.has('KeyS') || pad.down,
    throttle: Math.max(-1, Math.min(1,
      (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0)
      - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0) + pad.throttle)),
    // mouse/touch hold on the field climbs AND fires; FIRE button fires only
    fire: keys.has('Space') || keys.has('KeyJ') || roles.has('fire') || mouseClimb || pad.fire || deck.fire,
    bomb: performance.now() < bombUntil,
    confirm: confirmQueued,
  };
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.mode === 'play' && !ui.paused) setPaused(true);
});
addEventListener('blur', () => {
  keys.clear(); // keyup can be missed while unfocused; a still-held key
  // re-registers via key-repeat on refocus, so resume keeps held inputs
  if (game.mode === 'play' && !ui.paused) setPaused(true);
});

// --- loop ---
let last = performance.now(), acc = 0, savedBestFor = '', prevMode = game.mode;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shot) pollGamepad();
  setMusicIntensity(game.boss?.entered ? (game.boss.phase >= 2 ? 2 : 1) : 0);
  // BGM ducks on GAME OVER and restores on continue/restart/title —
  // synced from mode every frame so no exit path can strand it ducked.
  setMusicDuck(game.mode === 'over');
  if (!ui.paused) ui.time += dt;
  if (!ui.paused && !shot) {
    acc += dt;
    const bombsBefore = game.bombs;
    const input = readInput();
    let guard = 0;
    while (acc >= 1 / 60 && guard++ < 6) {
      step(game, input, 1 / 60);
      acc -= 1 / 60;
      input.bomb = false; input.confirm = false;
    }
    if (game.bombs < bombsBefore) bombUntil = 0; // buffered bomb consumed
    confirmQueued = false;
    for (const ev of game.events.splice(0)) playEvent(ev);
    if (game.mode === 'win' && savedBestFor !== `${game.mode}:${game.score}`) {
      savedBestFor = `${game.mode}:${game.score}`;
      if (game.score > ui.best) {
        ui.best = game.score; ui.newBest = true;
        store.set('pp_best', String(ui.best));
      }
    }
    if (game.mode === 'title') game.scroll += dt * 26; // gentle backdrop drift
  }
  if (game.mode !== prevMode) {
    if (['clear', 'win', 'over'].includes(game.mode)) ui.resultsAt = ui.time;
    prevMode = game.mode;
  }
  draw(ctx, game, ui);
}
requestAnimationFrame(frame);

// Test hook for headless playtests.
window.__paperPost = () => ({
  mode: game.mode, level: game.levelIdx + 1, score: game.score,
  hull: game.hull, shotLv: game.shotLv, kills: game.kills,
  rings: game.ringsGot, chain: game.chain, foes: game.foes.length,
  boss: game.boss ? { kind: game.boss.kind, hp: game.boss.hp, phase: game.boss.phase, entered: game.boss.entered } : null,
  warning: +game.warning.toFixed(2), chainTimer: +game.chainTimer.toFixed(2),
  graze: game.graze, option: game.option, ringsOnScreen: game.rings.length,
  capsules: game.capsules.length,
  respawns: game.respawns, continues: game.continues,
  continuesLeft: game.continuesLeft, restarts: game.restarts,
  levelStartScore: game.levelStartScore, eshots: game.eshots.length,
  invuln: +game.courier.invuln.toFixed(2), bounceT: +game.courier.bounceT.toFixed(2),
  courierY: Math.round(game.courier.y), vy: Math.round(game.courier.vy),
  lang: ui.lang, difficulty: ui.difficulty, paused: ui.paused, dist: Math.round(game.dist),
  muted: ui.muted, touchSeen: ui.touchSeen, newBest: ui.newBest, best: ui.best,
  pad: { ...pad }, pointers: pointers.size,
  checkpoint: game.checkpoint, checkpointBanner: +(game.checkpointBanner || 0).toFixed(2),
  music: musicState(), deck: { ...deck },
});

// Debug handle for headless respawn/checkpoint verification.
window.__paperPostDebug = { game, hurtCourier, continueGame, restartLevel, musicState };
