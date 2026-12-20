// PAPER POST — canvas renderer. Palette V2-04 蒸汽鐘樓 whole set:
// HERO #FAF0CA / BRASS #D4A373 / MID #4A3222 / GROUND #140F0C /
// ACCENT #F77F00, harmonised into a warm sunset (game-lighting-palettes).
// Phaser patterns applied without the engine: preload manifest, pixelArt
// (image-rendering + round positions), parallax scroll factors, depth
// ordering, tween-like easing on banners/panels.
import { LEVELS, BOSS_CORE, chainMul, CHAIN_WINDOW, VIEW_W, VIEW_H, WARN_Y, MAX_CONTINUES, checkpointAt } from './world.js';

export const PAL = { hero: '#FAF0CA', brass: '#D4A373', mid: '#4A3222', ground: '#140F0C', accent: '#F77F00' };
const SKIES = [
  ['#33566b', '#a85a4e', '#f08c4a', '#f7cf8a'],
  ['#2b3555', '#8a4a56', '#e07a3f', '#f2b879'],
  ['#1c2038', '#5e3550', '#c65f33', '#e89a5c'],
];

export const STR = {
  en: {
    sub: 'The fox courier vs. the ink thieves', start: 'TAKE OFF',
    how: ['HOLD ▲/W/mouse/touch — climb · RELEASE glide · ▼/S dive',
          '◀▶ throttle · SPACE/J stamps · X/K bomb · P pause · M mute',
          'Gamepad: stick/dpad fly · A/X fire · B/Y bomb · Start pause',
          'P capsules power up · stamp rings · graze ink for CHAIN',
          '⚠ Red zone: hitting the bottom = −1 HP + bounce back up',
          'HP 0 = GAME OVER: Continue ×3 (−25%, mid/boss checkpoint) / Restart / Title',
          'Beat all 3 town bosses — MISSION COMPLETE!'],
    score: 'SCORE', level: 'LEVEL', shot: 'SHOT', chain: 'CHAIN',
    warning: 'WARNING', warnSub: 'a huge ink signature approaches…',
    clear: 'MISSION COMPLETE!', next: 'NEXT TOWN ▶', win: 'ALL MAIL DELIVERED!',
    winSub: 'The last letter reached the lighthouse post office.',
    over: 'GAME OVER', overSub: 'Hull empty — the ink thieves got the mail this time.',
    again: 'FLY AGAIN', best: 'BEST', kills: 'Downed', rings: 'Rings',
    graze: 'Graze', maxChain: 'Max chain', paused: 'PAUSED', resume: 'RESUME ▶', restartLv: 'RESTART LEVEL', quitTitle: 'QUIT TO TITLE',
    fire: 'FIRE', bomb: 'BOMB', diff: ['EASY', 'NORMAL', 'HARD'],
    core: 'hit the glowing stamp-seal core ×2',
    respawn: 'BACK IN THE AIR!', respawnSub: 'respawned in this town — keep going',
    contBtn: 'CONTINUE', contNone: 'CONTINUE — none left', toTitle: 'TITLE',
    pullUp: '⚠ PULL UP! ⚠', contHud: 'CONT', newBest: '★ NEW BEST! ★', checkpoint: '✉ CHECKPOINT',
  },
  zh: {
    sub: '狐狸郵差大戰偷信的墨水怪', start: '起飛送件',
    how: ['按住 ▲/W/滑鼠/觸控 — 爬升 · 放開滑翔 · ▼/S 俯衝',
          '◀▶ 油門 · SPACE/J 射擊 · X/K 炸彈 · P 暫停 · M 靜音',
          '手把：搖桿/十字鍵飛行 · A/X 射擊 · B/Y 炸彈 · Start 暫停',
          '撿 P 膠囊強化 · 穿郵戳環 · 擦彈累積 CHAIN 連鎖',
          '⚠ 紅色警戒區：掉到底部扣 1 HP 並反彈回空中',
          'HP 歸零 GAME OVER：檢查點續關（中途／BOSS，每關 3 次，−25%）／重開／回標題',
          '擊敗三座郵鎮 BOSS — MISSION COMPLETE！'],
    score: '分數', level: '關卡', shot: '火力', chain: '連鎖',
    warning: 'WARNING 警告', warnSub: '巨大的墨水簽名正在接近…',
    clear: 'MISSION COMPLETE！', next: '前往下一鎮 ▶', win: '全部信件送達！',
    winSub: '最後一封信送到了燈塔郵局。',
    over: 'GAME OVER', overSub: '耐久歸零，這次信被墨水怪搶走了。',
    again: '再飛一次', best: '最佳', kills: '擊墜', rings: '郵戳環',
    graze: '擦彈', maxChain: '最高連鎖', paused: '暫停', resume: '繼續 ▶', restartLv: '重開本關', quitTitle: '回標題',
    fire: '射擊', bomb: '炸彈', diff: ['簡單', '普通', '困難'],
    core: '打發光的郵戳核心 ×2 傷害',
    respawn: '重新出發！', respawnSub: '在本鎮重生，繼續送件',
    contBtn: '檢查點續關', contNone: '續關次數已用完', toTitle: '回標題',
    pullUp: '⚠ 拉起！⚠', contHud: '續關', newBest: '★ 新紀錄！ ★', checkpoint: '✉ 檢查點',
  },
};

const ASSET_NAMES = ['hero', 'imp', 'bat', 'tank', 'ring', 'capsule', 'boom',
  'boss-inkking', 'boss-envelope', 'boss-owl',
  'isle-clock', 'isle-postbox', 'isle-windmill', 'isle-balloon', 'isle-lighthouse', 'isle-cottage',
  'balloon', 'postbox', 'option', 'stamp', 'splat', 'cloud2', 'cloud3', 'gull'];
const imgs = {};
let titleBg = null;
export function loadAssets() {
  // bundle.js sits in game/, module entry in game/src/ — resolve assets
  // relative to whichever script loaded us (sandbox-iframe safe).
  const scriptSrc = (typeof document !== 'undefined' && document.currentScript?.src) || '';
  const base = scriptSrc.includes('/src/')
    ? new URL('../assets/', scriptSrc)
    : new URL('assets/', scriptSrc || location.href);
  for (const n of ASSET_NAMES) {
    const im = new Image();
    im.src = new URL(`${n}.png`, base).href;
    imgs[n] = im;
  }
  titleBg = new Image();
  titleBg.src = new URL('title-bg.jpg', base).href;
}
const ready = (im) => im && im.complete && im.naturalWidth > 0;

// Button geometry shared with main.js hit-testing.
// Touch targets: every button is >=62 game px tall. On an 844x390
// landscape phone the canvas scales x0.722, so 62 game px renders
// 44.8 CSS px (the old 52px pause button rendered 37.6px — retest
// must-fix). FIRE/BOMB diameters 96/74 game px render 69/53 CSS px.
export const UI = {
  start: { x: 350, y: 464, w: 260, h: 62 },
  diff: [0, 1, 2].map((i) => ({ x: 330 + i * 104, y: 394, w: 96, h: 62 })),
  lang: { x: 856, y: 6, w: 92, h: 62 },
  confirm: { x: 350, y: 438, w: 260, h: 62 },
  goRestart: { x: 310, y: 272, w: 340, h: 62 },
  goContinue: { x: 310, y: 342, w: 340, h: 62 },
  goTitle: { x: 310, y: 412, w: 340, h: 62 },
  fire: { x: 878, y: 448, r: 48 },
  bomb: { x: 772, y: 474, r: 37 },
  pauseBtn: { x: 876, y: 72, w: 72, h: 62 },
  muteBtn: { x: 796, y: 72, w: 72, h: 62 },
  resume: { x: 350, y: 248, w: 260, h: 62 },
  restartLv: { x: 350, y: 318, w: 260, h: 62 },
  quitTitle: { x: 350, y: 388, w: 260, h: 62 },
};

const FONT = '"Trebuchet MS","PingFang TC","Microsoft JhengHei",sans-serif';
function text(ctx, s, x, y, size, color = PAL.hero, align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(20,15,12,.72)';
  ctx.fillText(s, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
function sprite(ctx, name, x, y, w, rot = 0, alpha = 1, silhouette = false) {
  const im = imgs[name];
  if (!ready(im)) return;
  const h = w * im.naturalHeight / im.naturalWidth;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (silhouette) ctx.filter = 'brightness(0) saturate(0)';
  ctx.translate(Math.round(x), Math.round(y));
  if (rot) ctx.rotate(rot);
  ctx.drawImage(im, -w / 2, -h / 2, w, h);
  ctx.restore();
}
function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.save();
  ctx.fillStyle = `rgba(20,15,12,${alpha})`;
  ctx.strokeStyle = PAL.brass; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function button(ctx, r, label, active = false, size = 24, disabled = false) {
  ctx.save();
  ctx.fillStyle = disabled ? 'rgba(60,52,48,.85)' : active ? PAL.accent : 'rgba(74,50,34,.92)';
  ctx.strokeStyle = disabled ? 'rgba(250,240,202,.35)' : PAL.hero; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, size,
    disabled ? 'rgba(250,240,202,.45)' : active ? '#fff' : PAL.hero);
}

// Bottom warning zone: red gradient + hazard stripes along the floor,
// brightening/pulsing with a PULL UP indicator when the courier is low.
// Drawn over the sky but under entities/HUD so it never hides gameplay.
function drawBottomWarning(ctx, g, S, t) {
  if (g.mode !== 'play') return;
  const low = g.courier.y > WARN_Y - 60;
  const pulse = low ? 0.5 + Math.sin(t * 10) * 0.5 : 0;
  const grad = ctx.createLinearGradient(0, WARN_Y, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(230,57,70,0)');
  grad.addColorStop(0.55, `rgba(230,57,70,${0.24 + pulse * 0.16})`);
  grad.addColorStop(1, `rgba(180,20,35,${0.52 + pulse * 0.28})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, WARN_Y, VIEW_W, VIEW_H - WARN_Y);
  // hazard stripes on the floor strip itself
  ctx.save();
  ctx.beginPath(); ctx.rect(0, VIEW_H - 34, VIEW_W, 34); ctx.clip();
  ctx.fillStyle = 'rgba(20,15,12,.55)';
  ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
  ctx.fillStyle = `rgba(230,57,70,${0.65 + pulse * 0.35})`;
  for (let x = -40; x < VIEW_W + 40; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, VIEW_H); ctx.lineTo(x + 28, VIEW_H - 34);
    ctx.lineTo(x + 52, VIEW_H - 34); ctx.lineTo(x + 24, VIEW_H);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = `rgba(255,90,90,${0.5 + pulse * 0.5})`;
  ctx.fillRect(0, WARN_Y, VIEW_W, 3);
  if (low && Math.floor(t * 4) % 4 !== 3) {
    ctx.save();
    ctx.fillStyle = 'rgba(150,15,25,.88)';
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(g.courier.x - 92, g.courier.y - 96, 184, 44, 12);
    ctx.fill(); ctx.stroke();
    ctx.restore();
    text(ctx, S.pullUp, g.courier.x, g.courier.y - 73, 25, '#ffffff');
  }
}

function drawSky(ctx, g, t) {
  const lv = LEVELS[g.levelIdx];
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  SKIES[lv.sky].forEach((c, i) => grad.addColorStop(i / 3, c));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // low sun + glow (gas-lamp top light, warm brass reflections)
  const sun = ctx.createRadialGradient(790, 330, 10, 790, 330, 340);
  sun.addColorStop(0, 'rgba(250,240,202,.85)');
  sun.addColorStop(0.25, 'rgba(247,127,0,.38)');
  sun.addColorStop(1, 'rgba(247,127,0,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(247,208,138,.82)';
  ctx.beginPath(); ctx.arc(790, 330, 30, 0, 7); ctx.fill();

  // distant post towns, wide ~1500px spacing (1.7x), slow parallax
  const spacing = 1500;
  for (let i = -1; i < 3; i++) {
    const idx = Math.floor(g.scroll * 0.32 / spacing) + i;
    const x = idx * spacing - g.scroll * 0.32 + 420;
    const name = lv.isles[((idx % lv.isles.length) + lv.isles.length) % lv.isles.length];
    sprite(ctx, name, x, 392 + Math.sin(idx * 2.3) * 16, 330, 0, 0.5);
  }
  // balloons + gulls mid-layer
  for (let i = 0; i < 3; i++) {
    const bx = ((i * 430 + 260 - g.scroll * 0.45) % 1240 + 1240) % 1240 - 140;
    sprite(ctx, 'balloon', bx, 150 + i * 62 + Math.sin(t * 0.7 + i * 2) * 9, 74, 0, 0.92);
  }
  for (let i = 0; i < 4; i++) {
    const gx = ((i * 310 + 120 - g.scroll * 0.8 - t * 26) % 1180 + 1180) % 1180 - 110;
    sprite(ctx, 'gull', gx, 84 + i * 38 + Math.sin(t * 2.4 + i * 1.7) * 7, 46, Math.sin(t * 3 + i) * 0.08, 0.9);
  }
  // clouds
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 360 + 90 - g.scroll * (0.22 + (i % 3) * 0.14)) % 1300 + 1300) % 1300 - 170;
    sprite(ctx, i % 2 ? 'cloud2' : 'cloud3', cx, 58 + (i * 53) % 210, 140 + (i % 3) * 42, 0, 0.5);
  }
  // foreground town isles (behind gameplay, low in frame)
  for (let i = -1; i < 3; i++) {
    const idx = Math.floor(g.scroll * 0.72 / spacing) + i;
    const x = idx * spacing - g.scroll * 0.72 + 1050;
    const name = lv.isles[(((idx + 2) % lv.isles.length) + lv.isles.length) % lv.isles.length];
    sprite(ctx, name, x, 548, 318, 0, 0.94);
  }
  // cloud sea
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 300 - g.scroll * 1.05) % 1500 + 1500) % 1500 - 220;
    sprite(ctx, i % 2 ? 'cloud3' : 'cloud2', cx, 556, 300, 0, 0.8);
  }
}

function drawEntities(ctx, g, t) {
  for (const r of g.rings) {
    const sq = Math.abs(Math.cos(t * 3.4 + r.t)) * 0.75 + 0.25;
    ctx.save(); ctx.translate(r.x, r.y + Math.sin(t * 2 + r.t) * 5); ctx.scale(sq, 1);
    sprite(ctx, 'ring', 0, 0, 58);
    ctx.restore();
  }
  for (const p of g.capsules) {
    const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 52);
    glow.addColorStop(0, 'rgba(247,127,0,.55)'); glow.addColorStop(1, 'rgba(247,127,0,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, 52, 0, 7); ctx.fill();
    sprite(ctx, 'capsule', p.x, p.y, 46, Math.sin(t * 4) * 0.22);
  }
  const foeW = { imp: 88, bat: 92, tank: 118 };
  for (const f of g.foes) {
    sprite(ctx, f.kind, f.x, f.y, foeW[f.kind], Math.sin(f.t * 6 + f.phase) * 0.06);
    if (f.flash > 0.3) {
      ctx.fillStyle = `rgba(255,255,255,${(f.flash - 0.3) * 0.7})`;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
    }
    if (f.kind === 'tank' && f.hp < f.maxHp) {
      ctx.fillStyle = 'rgba(20,15,12,.7)'; ctx.fillRect(f.x - 34, f.y - 66, 68, 8);
      ctx.fillStyle = PAL.accent; ctx.fillRect(f.x - 34, f.y - 66, 68 * Math.max(0, f.hp / f.maxHp), 8);
    }
  }
  const b = g.boss;
  if (b) {
    // Entrance演出: a black silhouette with one glowing red eye drifts
    // in under the darkened sky; full sprite + core reveal on entry.
    sprite(ctx, `boss-${b.kind}`, b.x, b.y, 302, Math.sin(b.t * 2.2) * 0.03, 1, !b.entered);
    if (!b.entered) {
      const core = BOSS_CORE[b.kind];
      const ex = b.x + core.dx, ey = b.y + core.dy;
      const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 26);
      eg.addColorStop(0, 'rgba(255,60,60,.95)');
      eg.addColorStop(0.4, 'rgba(230,57,70,.55)');
      eg.addColorStop(1, 'rgba(230,57,70,0)');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 26, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffdddd';
      ctx.beginPath(); ctx.arc(ex, ey, 4.5, 0, 7); ctx.fill();
    }
    if (b.flash > 0.3) {
      ctx.fillStyle = `rgba(255,255,255,${(b.flash - 0.3) * 0.55})`;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
    }
  }
  for (const s of g.bullets) sprite(ctx, 'stamp', s.x, s.y, 27, s.rot);
  for (const s of g.eshots) {
    // Saturated magenta core inside a thick near-black outline: the dark
    // rim separates it from pale clouds, the hot core from the dark sky.
    const pulse = 1 + Math.sin(t * 10 + s.x * 0.05) * 0.08;
    ctx.fillStyle = 'rgba(230,0,126,.28)';
    ctx.beginPath(); ctx.arc(s.x, s.y, 14 * pulse, 0, 7); ctx.fill();
    ctx.fillStyle = '#140f1e';
    ctx.beginPath(); ctx.arc(s.x, s.y, 10.5 * pulse, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff2e88';
    ctx.beginPath(); ctx.arc(s.x, s.y, 7 * pulse, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(s.x - 2.2, s.y - 2.2, 2.4, 0, 7); ctx.fill();
  }
  // courier + option paper planes
  const c = g.courier;
  const blink = c.invuln > 0 && Math.floor(t * 14) % 2 === 0;
  if (g.option) {
    sprite(ctx, 'option', c.x - 26, c.y - 56 + Math.sin(t * 5) * 5, 62, clampRot(c.vy));
    sprite(ctx, 'option', c.x - 26, c.y + 64 + Math.cos(t * 5) * 5, 62, clampRot(c.vy));
  }
  sprite(ctx, 'hero', c.x, c.y + Math.sin(t * 3.2) * 3, 152, clampRot(c.vy), blink ? 0.35 : 1);
  for (const e of g.fx) {
    const k = e.t / e.life;
    if (e.kind === 'boom') sprite(ctx, 'boom', e.x, e.y, (70 + k * 130) * e.scale, k * 0.7, 1 - k);
    else {
      ctx.save();
      ctx.strokeStyle = `rgba(247,127,0,${1 - k})`; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(e.x, e.y, 8 + k * 38 * e.scale, 0, 7); ctx.stroke();
      ctx.strokeStyle = `rgba(250,240,202,${1 - k})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, 4 + k * 24 * e.scale, 0, 7); ctx.stroke();
      ctx.restore();
    }
  }
  // Weakpoint core marker LAST — above hit particles/booms (retest: it
  // was drawn under the fx layer and read overexposed/covered). Glow
  // toned down, and a big x2 badge hangs under the core.
  if (b && b.entered) {
    const core = BOSS_CORE[b.kind];
    const cx = b.x + core.dx, cy = b.y + core.dy;
    const pulse = 1 + Math.sin(t * 6) * 0.14;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 48 * pulse);
    glow.addColorStop(0, 'rgba(255,255,255,.8)');
    glow.addColorStop(0.4, 'rgba(250,240,202,.5)');
    glow.addColorStop(0.75, 'rgba(247,127,0,.28)');
    glow.addColorStop(1, 'rgba(247,127,0,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, 48 * pulse, 0, 7); ctx.fill();
    sprite(ctx, 'ring', cx, cy, 54 * pulse, t * 1.6);
    ctx.save();
    const sonar = (t * 1.4) % 1;
    ctx.strokeStyle = `rgba(255,209,102,${0.85 * (1 - sonar)})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, 24 + sonar * 34, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, 23 * pulse, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#e63946'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = t * 2.2 + i * Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30);
      ctx.lineTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40);
      ctx.stroke();
    }
    ctx.restore();
    // x2 badge (dark pill so it reads over sprite, sky and particles)
    ctx.save();
    ctx.fillStyle = 'rgba(20,15,12,.88)';
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(cx - 27, cy + 42, 54, 32, 10); ctx.fill(); ctx.stroke();
    ctx.restore();
    text(ctx, '×2', cx, cy + 59, 25, '#ffd166');
  }
}
const clampRot = (vy) => Math.max(-0.34, Math.min(0.34, vy / 950));

function heart(ctx, x, y, s, on) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = on ? '#e63946' : 'rgba(250,240,202,.25)';
  ctx.strokeStyle = PAL.ground; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-11, -3, -6, -12, 0, -5);
  ctx.bezierCurveTo(6, -12, 11, -3, 0, 7);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawHud(ctx, g, ui, S) {
  ctx.fillStyle = 'rgba(20,15,12,.55)';
  ctx.fillRect(0, 0, VIEW_W, 58);
  text(ctx, `${S.score} ${g.score.toLocaleString()}`, 18, 18, 21, PAL.hero, 'left');
  const lv = LEVELS[g.levelIdx];
  text(ctx, `${S.level} ${lv.id} · ${ui.lang === 'zh' ? lv.nameZh : lv.nameEn}`, 18, 39, 14, PAL.brass, 'left');
  for (let i = 0; i < g.diff.hull; i++) heart(ctx, 318 + i * 26, 20, 1.1, i < g.hull);
  text(ctx, `${S.contHud} ×${Math.max(0, g.continuesLeft)}/${MAX_CONTINUES}`, 318, 44, 15,
    g.continuesLeft > 0 ? PAL.brass : '#ff8a8a', 'left');
  sprite(ctx, 'postbox', 402, 44, 16);
  text(ctx, `×${g.bombs}`, 416, 44, 16, PAL.hero, 'left');
  text(ctx, `${S.shot} Lv${g.shotLv}${g.option ? ' +OPT' : ''}`, 462, 44, 16, PAL.brass, 'left');
  if (g.chain > 1) {
    text(ctx, `${S.chain} ${g.chain}  ×${chainMul(g).toFixed(1)}`, 742, 20, 21, PAL.accent);
    ctx.fillStyle = 'rgba(250,240,202,.3)'; ctx.fillRect(668, 35, 148, 6);
    ctx.fillStyle = PAL.accent;
    ctx.fillRect(668, 35, 148 * Math.max(0, g.chainTimer / CHAIN_WINDOW), 6);
  }
  // route progress + distance/goal (same numbers the bar shows; dist is
  // capped at the goal so the boss fight reads "560 / 560m", never over)
  const frac = Math.min(1, g.dist / lv.len);
  ctx.fillStyle = 'rgba(250,240,202,.28)'; ctx.fillRect(18, 52, 150, 4);
  ctx.fillStyle = PAL.brass;
  ctx.fillRect(18, 52, 150 * frac, 4);
  sprite(ctx, 'option', 18 + 150 * frac, 52, 20);
  // mid-level checkpoint tick on the route bar (lit once banked)
  const cpX = 18 + 150 * (checkpointAt(lv) / lv.len);
  ctx.fillStyle = g.checkpoint >= checkpointAt(lv) ? '#ffd166' : 'rgba(250,240,202,.55)';
  ctx.fillRect(cpX - 1.5, 48, 3, 12);
  text(ctx, `${Math.floor(Math.min(g.dist, lv.len) / 10)} / ${lv.len / 10}m`, 180, 52, 13, PAL.brass, 'left');
  button(ctx, UI.lang, ui.lang === 'zh' ? 'EN' : '中文', false, 21);
  if (g.mode === 'play') {
    button(ctx, UI.pauseBtn, '❚❚', false, 24);
    button(ctx, UI.muteBtn, ui.muted ? 'M:OFF' : 'M:ON', !!ui.muted, 17);
  }

  const b = g.boss;
  if (b && b.entered) {
    // Name / HP bar / core hint live in one pill below the HUD strip
    // (HUD ends y58, pill y64-140) so none of them can overlap the HUD,
    // each other, or pale clouds behind them.
    panel(ctx, 215, 64, 530, 80, 0.55);
    const name = ui.lang === 'zh' ? lv.bossZh : lv.bossEn;
    text(ctx, `${name}${b.phase === 2 ? '  ⚠' : ''}`, 480, 82, 23, '#ffb3a0');
    ctx.fillStyle = 'rgba(20,15,12,.75)'; ctx.fillRect(230, 96, 500, 17);
    ctx.strokeStyle = PAL.brass; ctx.lineWidth = 2; ctx.strokeRect(230, 96, 500, 17);
    const hpFrac = Math.max(0, b.hp / b.maxHp);
    ctx.fillStyle = hpFrac > 0.5 ? PAL.accent : '#e63946';
    ctx.fillRect(232, 98, 496 * hpFrac, 13);
    text(ctx, S.core, 480, 130, 16, PAL.hero);
  }
  // Touch controls appear only after the first touch pointer, so desktop
  // play (and the clear/win panels) stay clean.
  if (g.mode !== 'play' || !ui.touchSeen) return;
  for (const [btn, label] of [[UI.fire, S.fire], [UI.bomb, S.bomb]]) {
    ctx.save();
    ctx.fillStyle = 'rgba(74,50,34,.55)';
    ctx.strokeStyle = 'rgba(250,240,202,.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(btn.x, btn.y, btn.r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
    text(ctx, label, btn.x, btn.y, btn.r > 40 ? 20 : 16);
  }
}

// Boss-approach darkness, front-loaded: the sky starts dying ~1100
// route units BEFORE the WARNING gate and an ease-out curve lands most
// of the darkening in the first third of the approach, so by the time
// WARNING fires the scene is already near-full dark (retest: the old
// constant darken only switched on with the banner, too late/flat).
export function bossDarkness(g) {
  if (g.boss) return g.boss.entered ? 0 : 1;
  if (g.warning > 0) return 0.85 + 0.15 * Math.max(0, 1 - g.warning / 2.2);
  const lv = LEVELS[g.levelIdx];
  const p = Math.max(0, Math.min(1, (g.dist - (lv.len - 1100)) / 1100));
  return 1 - Math.pow(1 - p, 3); // ease-out: front-loaded
}

function drawWarning(ctx, g, ui, S, t) {
  if (g.warning <= 0) return;
  const lv = LEVELS[g.levelIdx];
  const flash = Math.floor(t * 5) % 2 === 0;
  ctx.save();
  ctx.fillStyle = flash ? 'rgba(180,30,30,.86)' : 'rgba(20,15,12,.86)';
  ctx.fillRect(0, 190, VIEW_W, 120);
  ctx.fillStyle = PAL.hero;
  for (let x = -40; x < VIEW_W; x += 64) {
    ctx.save(); ctx.translate(x, 190); ctx.rotate(0.6); ctx.fillRect(0, -8, 26, 16); ctx.restore();
    ctx.save(); ctx.translate(x, 310); ctx.rotate(0.6); ctx.fillRect(0, -8, 26, 16); ctx.restore();
  }
  ctx.restore();
  text(ctx, `⚠ ${S.warning} ⚠`, 480, 228, 54, '#fff');
  text(ctx, ui.lang === 'zh' ? lv.bossZh : lv.bossEn, 480, 268, 27, '#ffd166');
  text(ctx, S.warnSub, 480, 294, 17, PAL.hero);
}

function statsLines(ctx, g, ui, S, y) {
  const st = g.clearStats || { score: g.score, kills: g.kills, rings: g.ringsGot, graze: g.graze, bestChain: g.bestChain };
  // Ceremony: score counts up over ~1.25s (ease-out), stars pop in one
  // by one behind it. ui.resultsAt is stamped on entering clear/win/over
  // (screenshot staging leaves it at -10 = already settled).
  const p = Math.max(0, Math.min(1, (ui.time - (ui.resultsAt ?? -10)) / 1.25));
  const eased = 1 - Math.pow(1 - p, 3);
  const shown = Math.round(st.score * eased);
  text(ctx, `${S.score}  ${shown.toLocaleString()}`, 480, y, 27, PAL.accent);
  text(ctx, `${S.kills} ${st.kills}    ${S.rings} ${st.rings}    ${S.graze} ${st.graze}    ${S.maxChain} ${st.bestChain}`,
    480, y + 40, 19, PAL.hero);
  const stars = st.rings >= 10 && st.bestChain >= 18 ? 3 : st.rings >= 5 ? 2 : 1;
  let starStr = '';
  for (let i = 0; i < 3; i++) starStr += (i < stars && p > 0.45 + i * 0.18) ? '★' : '☆';
  text(ctx, starStr, 480, y + 82, 38, '#ffd166');
}

export function draw(ctx, g, ui) {
  const S = STR[ui.lang] || STR.en;
  // World clock freezes behind menus/pause (g.time stops in over/clear/win);
  // only title/play animate. Menu count-up uses ui.time separately.
  const t = (g.mode === 'play' || g.mode === 'title') && !ui.paused ? ui.time : g.time;
  ctx.save();
  if (g.shake > 0 && g.mode === 'play' && !ui.paused) { // menus/pause never shake
    const m = g.shake * 16;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  if (g.mode === 'title') {
    if (ready(titleBg)) ctx.drawImage(titleBg, 0, 0, VIEW_W, VIEW_H);
    else drawSky(ctx, g, t);
    const grad = ctx.createLinearGradient(0, 250, 0, VIEW_H);
    grad.addColorStop(0, 'rgba(20,15,12,0)');
    grad.addColorStop(1, 'rgba(20,15,12,.88)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'PAPER POST', 480, 74, 74, PAL.hero);
    text(ctx, ui.lang === 'zh' ? '紙飛機郵差' : 'THE FOX COURIER', 480, 122, 26, PAL.accent);
    text(ctx, S.sub, 480, 152, 19, PAL.hero);
    panel(ctx, 128, 228, 704, 160, 0.52);
    S.how.forEach((line, i) => text(ctx, line, 480, 247 + i * 22, 16.5, PAL.hero));
    const diffs = ['easy', 'normal', 'hard'];
    UI.diff.forEach((r, i) => button(ctx, r, S.diff[i], ui.difficulty === diffs[i], 20));
    button(ctx, UI.start, `✉ ${S.start}`, true, 28);
    button(ctx, UI.lang, ui.lang === 'zh' ? 'EN' : '中文', false, 21);
    if (ui.best > 0) text(ctx, `${S.best} ${ui.best.toLocaleString()}`, 18, 24, 16, PAL.brass, 'left');
  } else {
    drawSky(ctx, g, t);
    drawBottomWarning(ctx, g, S, t);
    drawEntities(ctx, g, t);
    const dark = g.mode === 'play' ? bossDarkness(g) : 0;
    if (dark > 0.01) {
      // Boss approach/entrance演出: sunset dies down (front-loaded,
      // starts before WARNING) + vignette closes in while the
      // silhouette drifts in; HUD/WARNING stay lit above it.
      ctx.fillStyle = `rgba(10,6,22,${(0.46 * dark).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      const vg = ctx.createRadialGradient(480, 270, 240, 480, 270, 620);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(5,2,12,${(0.6 * dark).toFixed(3)})`);
      ctx.fillStyle = vg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    drawHud(ctx, g, ui, S);
    if (g.mode === 'play') drawWarning(ctx, g, ui, S, t);
    if (g.mode === 'clear' || g.mode === 'win') {
      ctx.fillStyle = 'rgba(20,15,12,.45)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      panel(ctx, 190, 104, 580, 410);
      sprite(ctx, 'ring', 480, 168, 74, Math.sin(t * 2) * 0.2);
      text(ctx, g.mode === 'win' ? S.win : S.clear, 480, 232, g.mode === 'win' ? 40 : 44, '#ffd166');
      if (g.mode === 'win') text(ctx, S.winSub, 480, 272, 18, PAL.hero);
      else text(ctx, `${S.level} ${LEVELS[g.levelIdx].id} · ${ui.lang === 'zh' ? LEVELS[g.levelIdx].nameZh : LEVELS[g.levelIdx].nameEn}`, 480, 272, 18, PAL.brass);
      statsLines(ctx, g, ui, S, 312);
      if (g.mode === 'win' && ui.newBest) {
        ctx.save(); ctx.translate(648, 142); ctx.rotate(-0.16);
        ctx.fillStyle = '#e63946'; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(-92, -21, 184, 42, 12); ctx.fill(); ctx.stroke();
        ctx.restore();
        ctx.save(); ctx.translate(648, 142); ctx.rotate(-0.16);
        text(ctx, S.newBest, 0, 1, 21, '#ffffff');
        ctx.restore();
      }
      button(ctx, UI.confirm, g.mode === 'win' ? S.again : S.next, true, 25);
    } else if (g.mode === 'over') {
      // GAME OVER menu (advisor consensus): Restart Level / Continue
      // (checkpoint, limited, -25%) / Title — all in the current level.
      ctx.fillStyle = 'rgba(20,15,12,.58)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      panel(ctx, 215, 30, 530, 462);
      sprite(ctx, 'splat', 480, 88, 78);
      text(ctx, S.over, 480, 152, 46, '#ff8a8a');
      text(ctx, S.overSub, 480, 188, 17, PAL.hero);
      text(ctx, `${S.level} ${LEVELS[g.levelIdx].id} · ${ui.lang === 'zh' ? LEVELS[g.levelIdx].nameZh : LEVELS[g.levelIdx].nameEn}    ${S.score} ${g.score.toLocaleString()}`,
        480, 220, 18, PAL.brass);
      text(ctx, `${S.kills} ${g.kills}    ${S.rings} ${g.ringsGot}    ${S.graze} ${g.graze}    ${S.maxChain} ${g.bestChain}`,
        480, 248, 16, PAL.hero);
      button(ctx, UI.goRestart,
        `${S.restartLv}  [R${g.continuesLeft > 0 ? '' : ' / Enter'}]`,
        g.continuesLeft <= 0, 23);
      if (g.continuesLeft > 0) {
        button(ctx, UI.goContinue, `${S.contBtn} ×${g.continuesLeft} (−25%)  [C]`, true, 23);
      } else {
        button(ctx, UI.goContinue, S.contNone, false, 23, true);
      }
      button(ctx, UI.goTitle, `${S.toTitle}  [T]`, false, 23);
    }
    if (g.levelBanner > 0 && g.mode === 'play' && !g.boss && g.warning <= 0 && g.respawnBanner <= 0) {
      // Level banner sits below the HUD strip (ends y58), never over it.
      panel(ctx, 280, 132, 400, 84, 0.5);
      text(ctx, `${S.level} ${LEVELS[g.levelIdx].id}`, 480, 160, 38, '#ffd166');
      text(ctx, ui.lang === 'zh' ? LEVELS[g.levelIdx].nameZh : LEVELS[g.levelIdx].nameEn, 480, 196, 20, PAL.hero);
    }
    if (g.respawnBanner > 0 && g.mode === 'play') {
      // Below the boss pill (ends y140) so a boss-checkpoint respawn
      // banner never covers the boss name/HP bar.
      panel(ctx, 260, 148, 440, 76, 0.5);
      text(ctx, S.respawn, 480, 174, 36, '#ffd166');
      text(ctx, `${S.level} ${LEVELS[g.levelIdx].id} · ${S.respawnSub}`, 480, 206, 17, PAL.hero);
    }
    if (g.checkpointBanner > 0 && g.mode === 'play' && g.respawnBanner <= 0) {
      panel(ctx, 360, 70, 240, 46, 0.55);
      text(ctx, S.checkpoint, 480, 94, 24, '#ffd166');
    }
    if (ui.paused) {
      ctx.fillStyle = 'rgba(20,15,12,.62)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      panel(ctx, 300, 118, 360, 344);
      sprite(ctx, 'hero', 480, 172, 118);
      text(ctx, `❚❚ ${S.paused}`, 480, 222, 36, '#ffd166');
      button(ctx, UI.resume, S.resume, true, 24);
      button(ctx, UI.restartLv, S.restartLv, false, 22);
      button(ctx, UI.quitTitle, S.quitTitle, false, 22);
    }
  }
  ctx.restore();
  if (g.flash > 0) {
    ctx.fillStyle = `rgba(250,240,202,${Math.min(0.85, g.flash)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
