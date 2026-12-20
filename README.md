# PAPER POST — 紙飛機郵差 🦊✉️

**▶ Play / 試玩：https://cassim1030.github.io/paper-post-flight/**

A pixel-art horizontal flight shooter: a fox courier with aviator goggles
and a red mailbag rides a paper plane over floating post towns at sunset,
shooting postage stamps at black ink-blob thieves (white cartoon gloves
and all) to deliver the last letter. Three towns, three bosses, a
**MISSION COMPLETE** screen after every town.

像素風橫向飛行射擊：戴飛行護目鏡、揹紅郵包的小狐狸郵差騎紙飛機，
穿越夕陽下的浮空郵鎮，用郵票彈打退偷信的墨水怪（還戴白手套），
把最後一封信送到。三座郵鎮、三隻 BOSS，每過一鎮都有
**MISSION COMPLETE** 結算畫面。

![Boss fight](screenshots/1-play.jpg)
![Title](screenshots/2-title.jpg)
![Mission complete](screenshots/3-mission-complete.jpg)

## How to Play / 操作說明

### PC
| Action | Keys |
|---|---|
| Climb (hold) / glide down (release) / dive | `↑` / `W` / hold mouse · dive `↓` / `S` |
| Throttle | `←` `→` (or `A` / `D`) |
| Stamp shots | `SPACE` / `J` / mouse hold |
| Ink bomb (clears enemy shots) | `X` / `K` |
| Pause (Resume / Restart Level / Quit to Title) | `P` / `Esc` or ❚❚ button; auto-pauses when the tab loses focus; held climb/fire inputs survive pause/resume |
| GAME OVER menu | `R` Restart Level · `C` / `Enter` Continue (checkpoint; Enter = Restart once continues are exhausted) · `T` Title, or tap the buttons. BGM fades/ducks on GAME OVER and restores on Continue/Restart/Title |
| Mute (music-box BGM + SFX; boss fights add a faster harmony layer, phase 2 adds echo/pulse) | `M` or the M:ON/OFF button |
| Gamepad | stick / dpad — climb + throttle · `A`/`X` — fire · `B`/`Y` — bomb · `Start` — pause / confirm |
| Language | `L` (or the EN/中文 button) |
| Difficulty | title-screen buttons or `1` `2` `3` |

### Mobile / 手機
- **Hold anywhere** on the field — climb + fire; release to glide down.
  (Two fingers work: hold to climb with one, tap buttons with the other.)
- **FIRE / 射擊** and **BOMB / 炸彈** buttons appear after your first
  touch (hidden on desktop). All touch targets render ≥44 CSS px on an
  844×390 landscape phone (buttons 62 game px tall, FIRE/BOMB Ø69/53px).
  Portrait phones get the canvas pinned to the top, a slim rotate strip
  under it, and a full touch control deck (hold CLIMB / FIRE, BOMB,
  PAUSE, START/OK + tips) filling the rest of the screen — no blank
  bars, no clipped buttons.
- **FIRE / 射擊** button — shoot without climbing.
- **BOMB / 炸彈** button — ink bomb. **❚❚** (top-right) — pause menu:
  Resume / Restart Level / Quit to Title. 暫停選單：繼續／重開本關／回標題；
  切換分頁或視窗失焦會自動暫停，暫停時靜音、畫面與計時凍結。
- 按住畫面任意處 — 爬升＋射擊；放開滑翔下降。FIRE 只射擊、BOMB 放炸彈。

### Goal / 目標
- Fly through 3 post towns: **Postbox Village → Clock-Tower Town →
  Lighthouse Post Office**. Each ends with a WARNING and a boss:
  **INK KING 墨水大王**, **ENVELOPE KING 信封大王** (the one-eyed envelope),
  **CLOCK POSTMASTER 鐘樓郵局長** (brass owl mech). Bosses summon ink imps,
  fire spread/aimed ink, and in phase 2 add dash + **ring bursts** (with a
  gap aimed at you) — hit the pulsing **stamp-seal core for ×2 damage**
  (marker + ×2 badge draw above hit particles). The WARNING names the
  boss, the sky darkens and it drifts in as a red-eyed silhouette before
  the full sprite reveals. Boss entry guarantees **shot Lv2 + option
  planes** (measured wall without it: Lv1 TTK 62–90s, Lv2-no-options
  25–42s), phase 2 drops a **P capsule**, and a relief capsule drifts in
  every 12s while below Lv3. Measured TTK: full-run autopilot averages
  **8.4 / 10.7 / 12.8s** per boss; normal Lv3+OPT power 8.4 / 10.6 /
  14.2s. Ring/collectible spawning pauses during the duel. Enemy ink is a saturated magenta core in a dark outline, readable
  on pale clouds and dark sky alike. The HUD route bar shows distance /
  goal (e.g. `260 / 560m`, capped at the goal during the boss). Clear a
  town for **MISSION COMPLETE** (stars, score, kills, rings, graze, max
  chain); clear all three to deliver the mail — beat your best score for
  the **★ NEW BEST! ★** badge.
- **P capsules** raise shot level (single → double → 3-way + option paper
  planes). Golden **stamp rings** and **grazing** enemy ink build your
  **CHAIN** multiplier (4.0s chain window; graze = +3 chain, +50 score).
  MISSION COMPLETE / win screens count the score up with stars popping
  in. EASY / NORMAL / HARD on the title screen.
- 飛越三座郵鎮，每鎮結尾 WARNING 後打 BOSS；打發光郵戳核心 ×2 傷害。
  撿 P 膠囊強化火力（單發→雙發→三向＋僚機紙飛機），穿郵戳環與擦彈累積
  CHAIN 連鎖倍率。標題畫面可選簡單／普通／困難。

### Falling & GAME OVER / 掉落與 GAME OVER（顧問共識設計）
- **Bottom warning zone**: a red gradient + hazard stripes mark the
  floor, with a flashing **⚠ PULL UP!** indicator when you fly low.
  **Hitting the bottom costs 1 HP** (hearts in the HUD), bounces you
  back to ~40% screen height in 0.35s, grants 1.8s flashing
  invincibility against ink/enemies, and clears nearby enemy bullets
  — with **no wait or pause**, the world keeps scrolling. Fall damage
  always applies (even while flashing), so holding down drains HP to
  GAME OVER in ~6s and you can never skip a level by falling.
- **HP 0 = GAME OVER** screen with three options, always in the
  **current level** (dying on Level 2 never sends you back to
  Level 1; there is no automatic in-level respawn):
  - **RESTART LEVEL** `[R]` — back to this town's start; score/stats
    return to what they were when you entered the level.
  - **CONTINUE** `[C]` / `Enter` — checkpoint respawn: the **mid-level
    checkpoint** (halfway, banked with a ✉ CHECKPOINT banner + route-bar
    tick) or the boss checkpoint if you reached the boss, otherwise
    level start. Hull refilled, **−25% score**, limited to **3 continues
    per level** (HUD shows `CONT ×n/3`; the button greys out when
    exhausted and `Enter` then means Restart Level).
  - **TITLE** `[T]` — back to the title screen.
- 底部有紅色警戒區（紅色漸層＋斜紋＋低飛時閃爍「⚠ 拉起！」）。
  **掉到底部扣 1 HP**，0.35 秒反彈回約 40% 螢幕高度，1.8 秒閃爍
  無敵（對墨彈/敵人），並清除附近敵彈，全程**不停頓**、世界照常
  捲動；掉落傷害必扣（閃爍中也扣），按住下降約 6 秒就 GAME OVER，
  無法靠掉底跳關。
- **HP 歸零 = GAME OVER** 選單，永遠留在**本關**（第 2 關死不會回
  第 1 關，也沒有自動重生）：**重開本關** `[R]`（回本鎮起點，
  分數/統計回到進關時）、**檢查點續關** `[C]`/`Enter`（**中途檢查點**
  或 BOSS 檢查點重生，未到中途則回起點；耐久補滿，**分數 −25%**，
  **每關限 3 次**，HUD 顯示續關次數，用完按鈕灰化且 `Enter` 改為
  重開本關）、**回標題** `[T]`。GAME OVER 時 BGM 淡出壓低，
  續關/重開/回標題後恢復。

## Art / 美術
- Style: 16-bit pixel art, derived from the approved concept image
  (fox courier, ink blobs with white gloves, one-eyed envelope boss,
  clock-tower post towns, red postboxes, windmill, waterfalls, golden
  stamp rings, warm sunset). Sprites were generated as magenta-background
  sheets from that concept, then keyed, trimmed and colour-quantized.
- Palette **V2-04 蒸汽鐘樓** (whole set): HERO `#FAF0CA` · BRASS `#D4A373` ·
  MID `#4A3222` · GROUND `#140F0C` · ACCENT `#F77F00`, harmonised into the
  warm sunset skies. Island spacing is wide (~1500px, ≈1.7×) so towns read
  as landmarks.
- 色票 V2-04 蒸汽鐘樓整套使用，融入暖色夕陽；島嶼間隔拉長約 1.7 倍。

## Skills used / 使用的 skill
- `game-lighting-palettes` — V2-04 palette, gas-lamp/sunset lighting.
- `phaser` (patterns) — preload manifest, pixelArt rendering, parallax
  scroll factors, depth order, tween-like banners (canvas engine, no Phaser runtime).
- `pixelfx` — particle bursts, golden stamp ramp, hitstop juice.
- `opensprite` — trimmed sprites with centre pivots from keyed sheets.
- `game_level_design` — art gate first, level/boss data tables decoupled
  from the engine, solver (validator autopilot) before difficulty claims.
- `game-template` — smoke-test/headless screenshot flow.

## Tech / 技術
- Pure world model (`game/src/world.js`, deterministic per seed) + canvas
  renderer + synthesized WebAudio SFX/music-box loop. No build step, no
  dependencies. `game/bundle.js` is a classic-script bundle (generated by
  `node tools/bundle.mjs`) so the game also boots in a
  `sandbox="allow-scripts"` iframe; `index.html` at repo root serves
  GitHub Pages, `game/index.html` is the hand-in entry.
- Balance is measured: `node tools/validate.mjs` autopilots 200 seeded
  Normal runs (gate ≥190 wins; the bot uses the same GAME OVER
  Continue/Restart options as a player). Latest: **200/200 wins,
  1 respawn, 1 continue, 0 restarts**, avg score 105,671
  (`tools/validate-report.txt`). Fall/death mechanics are checked by
  `node tools/test-mechanics.mjs` (hold-down GAME OVER timing, bounce,
  continue limit, level-2 death stays level 2).
- Play locally: `node serve.ts` → http://localhost:8080
  (or open `index.html`). Hand-in check: `MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Monsters & bosses / 怪物與 BOSS
- Ink imp 墨團 · Stamp bat 郵票蝙蝠 · Ink-bottle tank 墨水瓶坦克
- Lv1 INK KING 墨水大王 · Lv2 ENVELOPE KING 信封大王 ·
  Lv3 CLOCK POSTMASTER 鐘樓郵局長
